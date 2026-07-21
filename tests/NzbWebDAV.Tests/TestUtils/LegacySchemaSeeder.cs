using System.Data;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using NzbWebDAV.Database;
using NzbWebDAV.Database.Models;

namespace NzbWebDAV.Tests.TestUtils;

/// <summary>
/// Seeds DavItems into a database that has deliberately been migrated to an older
/// schema.
/// </summary>
/// <remarks>
/// Migration tests build a pre-migration database and then seed rows into it. Seeding
/// through EF writes every property of the *current* model, so the moment a new
/// DavItems column is added, EF emits it and SQLite rejects the insert with
/// "table DavItems has no column named ...". The tests then fail for a reason that has
/// nothing to do with the migration under test.
///
/// Pre-adding the column is not a fix either: the migration that introduces it runs
/// later in the same test and fails with "duplicate column name".
///
/// So the insert is built from the columns the schema actually has right now,
/// discovered via PRAGMA table_info. Seeding is decoupled from the live model, and no
/// future DavItems column needs a change here.
/// </remarks>
public static class LegacySchemaSeeder
{
    public static async Task InsertDavItemsAsync(DavDatabaseContext ctx, IReadOnlyList<DavItem> items)
    {
        if (items.Count == 0) return;

        var connection = (SqliteConnection)ctx.Database.GetDbConnection();
        if (connection.State != ConnectionState.Open)
            await connection.OpenAsync();

        var available = await GetColumnsAsync(connection);
        // Intersect in a fixed order so the INSERT column list and the parameter list
        // cannot drift apart.
        var columns = AllValues(items[0]).Keys.Where(available.Contains).ToList();

        await using var transaction = await connection.BeginTransactionAsync();
        await using var command = connection.CreateCommand();
        command.Transaction = (SqliteTransaction)transaction;
        command.CommandText =
            $"INSERT INTO DavItems ({string.Join(", ", columns)}) " +
            $"VALUES ({string.Join(", ", columns.Select(c => "$" + c))})";

        foreach (var column in columns)
            command.Parameters.Add(new SqliteParameter("$" + column, DBNull.Value));
        await command.PrepareAsync();

        foreach (var item in items)
        {
            var values = AllValues(item);
            foreach (var column in columns)
                command.Parameters["$" + column].Value = values[column] ?? DBNull.Value;
            await command.ExecuteNonQueryAsync();
        }

        await transaction.CommitAsync();
    }

    private static async Task<HashSet<string>> GetColumnsAsync(SqliteConnection connection)
    {
        var columns = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
        await using var command = connection.CreateCommand();
        command.CommandText = "SELECT name FROM pragma_table_info('DavItems')";
        await using var reader = await command.ExecuteReaderAsync();
        while (await reader.ReadAsync()) columns.Add(reader.GetString(0));
        return columns;
    }

    /// <summary>
    /// Every DavItems column this seeder knows how to write, in a stable order. Columns
    /// missing from the target schema are dropped by the caller.
    /// </summary>
    /// Guids and DateTimes are passed as CLR values so Microsoft.Data.Sqlite formats them
    /// exactly the way it does for EF's own inserts. The DateTimeOffset columns are the
    /// exception: DavDatabaseContext converts those to unix seconds explicitly, so the
    /// same conversion is applied here.
    private static Dictionary<string, object?> AllValues(DavItem item) => new()
    {
        ["Id"] = item.Id,
        ["IdPrefix"] = item.IdPrefix,
        ["CreatedAt"] = item.CreatedAt,
        ["ParentId"] = item.ParentId,
        ["Name"] = item.Name,
        ["FileSize"] = item.FileSize,
        ["Type"] = (int)item.Type,
        ["SubType"] = (int)item.SubType,
        ["Path"] = item.Path,
        ["ReleaseDate"] = item.ReleaseDate?.ToUnixTimeSeconds(),
        ["LastHealthCheck"] = item.LastHealthCheck?.ToUnixTimeSeconds(),
        ["NextHealthCheck"] = item.NextHealthCheck?.ToUnixTimeSeconds(),
        ["HistoryItemId"] = item.HistoryItemId,
        ["FileBlobId"] = item.FileBlobId,
        ["NzbBlobId"] = item.NzbBlobId,
        ["RecoveryBlobId"] = item.RecoveryBlobId,
    };
}
