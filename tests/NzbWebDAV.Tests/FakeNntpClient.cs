using NzbWebDAV.Clients.Usenet;
using NzbWebDAV.Clients.Usenet.Models;
using NzbWebDAV.Exceptions;
using NzbWebDAV.Models.Nzb;
using NzbWebDAV.Streams;
using UsenetSharp.Models;

namespace NzbWebDAV.Tests;

/// <summary>
/// An in-memory INntpClient backed by a dictionary of decoded article bodies. Articles
/// can be marked dead to simulate DMCA/retention losses; dead articles throw
/// UsenetArticleNotFoundException exactly like the real client.
/// </summary>
public sealed class FakeNntpClient : INntpClient
{
    private sealed record Article(long PartOffset, byte[] Body);

    private readonly Dictionary<string, Article> _articles = new();
    private readonly HashSet<string> _dead = [];

    public void AddArticle(string segmentId, long partOffset, byte[] body)
        => _articles[segmentId] = new Article(partOffset, body);

    /// <summary>Splits a file into fixed-size segments with ids "{prefix}-{i}".</summary>
    public string[] AddFile(string prefix, byte[] data, int segmentSize)
    {
        var ids = new List<string>();
        for (var offset = 0; offset < data.Length; offset += segmentSize)
        {
            var id = $"{prefix}-{ids.Count}";
            AddArticle(id, offset, data[offset..Math.Min(offset + segmentSize, data.Length)]);
            ids.Add(id);
        }

        return ids.ToArray();
    }

    public void MarkDead(params string[] segmentIds)
    {
        foreach (var id in segmentIds) _dead.Add(id);
    }

    private Article GetAliveArticle(string segmentId)
    {
        if (_dead.Contains(segmentId) || !_articles.TryGetValue(segmentId, out var article))
            throw new UsenetArticleNotFoundException(segmentId);
        return article;
    }

    private UsenetYencHeader HeaderOf(string segmentId)
    {
        var article = GetAliveArticle(segmentId);
        return new UsenetYencHeader
        {
            FileName = "fake.bin",
            FileSize = 0,
            LineLength = 128,
            PartNumber = 1,
            TotalParts = 1,
            PartOffset = article.PartOffset,
            PartSize = article.Body.Length,
        };
    }

    public Task ConnectAsync(string host, int port, bool useSsl, CancellationToken cancellationToken)
        => Task.CompletedTask;

    public Task<UsenetResponse> AuthenticateAsync(string user, string pass, CancellationToken cancellationToken)
        => Task.FromResult(new UsenetResponse { ResponseCode = 281, ResponseMessage = "ok" });

    public Task<UsenetStatResponse> StatAsync(SegmentId segmentId, CancellationToken cancellationToken)
    {
        var id = segmentId.ToString();
        var exists = !_dead.Contains(id) && _articles.ContainsKey(id);
        return Task.FromResult(new UsenetStatResponse
        {
            ResponseCode = exists ? 223 : 430,
            ResponseMessage = exists ? "exists" : "no such article",
            ArticleExists = exists,
        });
    }

    public Task<UsenetHeadResponse> HeadAsync(SegmentId segmentId, CancellationToken cancellationToken)
        => throw new NotSupportedException();

    public Task<UsenetDecodedBodyResponse> DecodedBodyAsync(SegmentId segmentId, CancellationToken cancellationToken)
    {
        var id = segmentId.ToString();
        var article = GetAliveArticle(id);
        return Task.FromResult(new UsenetDecodedBodyResponse
        {
            ResponseCode = 222,
            ResponseMessage = "body follows",
            SegmentId = id,
            Stream = new CachedYencStream(HeaderOf(id), new MemoryStream(article.Body)),
        });
    }

    public Task<UsenetDecodedBodyResponse> DecodedBodyAsync(
        SegmentId segmentId, Action<ArticleBodyResult>? onConnectionReadyAgain, CancellationToken cancellationToken)
        => DecodedBodyAsync(segmentId, cancellationToken);

    public Task<UsenetDecodedArticleResponse> DecodedArticleAsync(SegmentId segmentId, CancellationToken cancellationToken)
        => throw new NotSupportedException();

    public Task<UsenetDecodedArticleResponse> DecodedArticleAsync(
        SegmentId segmentId, Action<ArticleBodyResult>? onConnectionReadyAgain, CancellationToken cancellationToken)
        => throw new NotSupportedException();

    public Task<UsenetDateResponse> DateAsync(CancellationToken cancellationToken)
        => throw new NotSupportedException();

    public Task<UsenetExclusiveConnection> AcquireExclusiveConnectionAsync(
        string segmentId, CancellationToken cancellationToken)
        => Task.FromResult(new UsenetExclusiveConnection(null));

    public Task<UsenetDecodedBodyResponse> DecodedBodyAsync(
        SegmentId segmentId, UsenetExclusiveConnection connection, CancellationToken cancellationToken)
        => DecodedBodyAsync(segmentId, cancellationToken);

    public Task<UsenetDecodedArticleResponse> DecodedArticleAsync(
        SegmentId segmentId, UsenetExclusiveConnection connection, CancellationToken cancellationToken)
        => throw new NotSupportedException();

    public Task<UsenetYencHeader> GetYencHeadersAsync(string segmentId, CancellationToken ct)
        => Task.FromResult(HeaderOf(segmentId));

    public Task<long> GetFileSizeAsync(NzbFile file, CancellationToken ct)
    {
        var last = GetAliveArticle(file.Segments[^1].MessageId);
        return Task.FromResult(last.PartOffset + last.Body.Length);
    }

    public Task<NzbFileStream> GetFileStream(NzbFile nzbFile, int articleBufferSize, CancellationToken ct)
        => Task.FromResult(GetFileStream(nzbFile.GetSegmentIds(), GetFileSizeAsync(nzbFile, ct).Result, articleBufferSize));

    public NzbFileStream GetFileStream(NzbFile nzbFile, long fileSize, int articleBufferSize)
        => GetFileStream(nzbFile.GetSegmentIds(), fileSize, articleBufferSize);

    public NzbFileStream GetFileStream(string[] segmentIds, long fileSize, int articleBufferSize)
        => new(segmentIds, fileSize, this, articleBufferSize);

    public async Task CheckAllSegmentsAsync(
        IEnumerable<string> segmentIds, int concurrency, IProgress<int>? progress, CancellationToken cancellationToken)
    {
        foreach (var id in segmentIds)
        {
            if (_dead.Contains(id) || !_articles.ContainsKey(id))
                throw new UsenetArticleNotFoundException(id);
        }

        await Task.CompletedTask;
    }

    public void Dispose()
    {
    }
}
