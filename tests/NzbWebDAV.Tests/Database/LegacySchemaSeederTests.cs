using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using NzbWebDAV.Database;
using NzbWebDAV.Database.Models;
using NzbWebDAV.Tests.TestUtils;

namespace NzbWebDAV.Tests.Database;

/// <summary>
/// The migration tests seed DavItems into a deliberately older schema. These cover the
/// property that makes that safe: the seeder writes only the columns the schema has, so
/// adding a column to the model cannot break seeding.
/// </summary>
public sealed class LegacySchemaSeederTests
{
    [Fact]
    public async Task Seeds_IntoASchemaMissingAColumnTheModelHas()
    {
        // NzbBlobId stands in for "a column the current model has but this older schema
        // does not". Seeding through EF would emit it and fail; the seeder must not.
        await using var harness = await Harness.CreateAsync(omitColumn: "NzbBlobId");

        var item = NewFile();
        await LegacySchemaSeeder.InsertDavItemsAsync(harness.Context, [item]);

        var ids = await ReadIdsAsync(harness.Connection);
        Assert.Equal([item.Id], ids);
    }

    [Fact]
    public async Task SeedingThroughEfWouldFailOnTheSameSchema()
    {
        // Pins the reason the seeder exists. EF writes every mapped property, so it emits
        // the missing column and SQLite rejects the insert. If this ever stops throwing,
        // the coupling is gone and the seeder can go with it.
        await using var harness = await Harness.CreateAsync(omitColumn: "NzbBlobId");

        harness.Context.Items.Add(NewFile());

        var ex = await Assert.ThrowsAsync<DbUpdateException>(
            () => harness.Context.SaveChangesAsync());
        Assert.Contains("NzbBlobId", ex.InnerException?.Message ?? "");
    }

    [Fact]
    public async Task SeededRowsRoundTripThroughEfOnceTheColumnExists()
    {
        // Guarantees the seeder writes values in the same representation EF reads back,
        // so assertions in the migration tests are comparing like with like.
        await using var harness = await Harness.CreateAsync(omitColumn: null);

        var item = NewFile();
        await LegacySchemaSeeder.InsertDavItemsAsync(harness.Context, [item]);
        harness.Context.ChangeTracker.Clear();

        var loaded = await harness.Context.Items.AsNoTracking().SingleAsync();
        Assert.Equal(item.Id, loaded.Id);
        Assert.Equal(item.Path, loaded.Path);
        Assert.Equal(item.Name, loaded.Name);
        Assert.Equal(item.FileSize, loaded.FileSize);
        Assert.Equal(item.Type, loaded.Type);
        Assert.Equal(item.SubType, loaded.SubType);
    }

    [Fact]
    public async Task InsertingNothingIsANoOp()
    {
        await using var harness = await Harness.CreateAsync(omitColumn: null);

        await LegacySchemaSeeder.InsertDavItemsAsync(harness.Context, []);

        Assert.Empty(await ReadIdsAsync(harness.Connection));
    }

    private static DavItem NewFile()
    {
        var id = Guid.NewGuid();
        return new DavItem
        {
            Id = id,
            IdPrefix = id.ToString()[..5],
            CreatedAt = DateTime.Now,
            ParentId = null,
            Name = "file.mkv",
            FileSize = 1_024,
            Type = DavItem.ItemType.UsenetFile,
            SubType = DavItem.ItemSubType.NzbFile,
            Path = "/content/file.mkv",
        };
    }

    private static async Task<List<Guid>> ReadIdsAsync(SqliteConnection connection)
    {
        var ids = new List<Guid>();
        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT Id FROM DavItems";
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync()) ids.Add(reader.GetGuid(0));
        return ids;
    }

    private sealed class Harness : IAsyncDisposable
    {
        public required DavDatabaseContext Context { get; init; }
        public required SqliteConnection Connection { get; init; }

        /// <param name="omitColumn">
        /// A DavItems column to leave out of the table, standing in for a column the
        /// current model has but an older schema does not.
        /// </param>
        public static async Task<Harness> CreateAsync(string? omitColumn)
        {
            var connection = new SqliteConnection("Data Source=:memory:");
            await connection.OpenAsync();

            var columns = new List<string>
            {
                "Id TEXT NOT NULL PRIMARY KEY",
                "IdPrefix TEXT NOT NULL",
                "CreatedAt TEXT NOT NULL",
                "ParentId TEXT NULL",
                "Name TEXT NOT NULL",
                "FileSize INTEGER NULL",
                "Type INTEGER NOT NULL",
                "SubType INTEGER NOT NULL",
                "Path TEXT NOT NULL",
                "ReleaseDate INTEGER NULL",
                "LastHealthCheck INTEGER NULL",
                "NextHealthCheck INTEGER NULL",
                "HistoryItemId TEXT NULL",
                "FileBlobId TEXT NULL",
                "NzbBlobId TEXT NULL",
                "RecoveryBlobId TEXT NULL",
            };
            if (omitColumn != null)
                columns.RemoveAll(c => c.StartsWith(omitColumn + " ", StringComparison.Ordinal));

            await using (var create = connection.CreateCommand())
            {
                create.CommandText = $"CREATE TABLE DavItems ({string.Join(", ", columns)})";
                await create.ExecuteNonQueryAsync();
            }

            var options = new DbContextOptionsBuilder<DavDatabaseContext>()
                .UseSqlite(connection)
                .Options;
            return new Harness { Context = new DavDatabaseContext(options), Connection = connection };
        }

        public async ValueTask DisposeAsync()
        {
            await Context.DisposeAsync();
            await Connection.DisposeAsync();
        }
    }
}
