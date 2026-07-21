using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using NzbWebDAV.Clients.Usenet;
using NzbWebDAV.Config;
using NzbWebDAV.Database;
using NzbWebDAV.Services;

namespace NzbWebDAV.Api.Controllers.RepairItem;

/// <summary>
/// Runs a PAR2 repair against a single item on demand. Useful for retrying an item
/// that previously came back Infeasible -- for example once more recovery volumes
/// have been posted -- without waiting for its next scheduled health check.
/// </summary>
[ApiController]
[Route("api/repair-item")]
public class RepairItemController(
    DavDatabaseClient dbClient,
    UsenetHealthCheckClient healthCheckClient,
    ConfigManager configManager
) : BaseApiController
{
    protected override async Task<IActionResult> HandleRequest()
    {
        var request = new RepairItemRequest(HttpContext);

        var davItem = await dbClient.Ctx.Items
            .FirstOrDefaultAsync(x => x.Id == request.DavItemId, request.CancellationToken)
            .ConfigureAwait(false);
        if (davItem == null)
            return NotFound(new RepairItemResponse { Status = false, Error = "No such item." });

        var result = await new Par2RepairService(healthCheckClient, configManager.GetPar2MaxConcurrentRepairs())
            .RepairAsync(davItem, dbClient, request.CancellationToken)
            .ConfigureAwait(false);

        // RepairAsync persists the recovery blob and stamps DavItem.RecoveryBlobId,
        // but leaves committing to the caller so a failed repair changes nothing.
        if (result.Outcome == Par2RepairOutcome.Repaired)
            await dbClient.Ctx.SaveChangesAsync(request.CancellationToken).ConfigureAwait(false);

        return Ok(new RepairItemResponse
        {
            Outcome = result.Outcome.ToString(),
            Message = result.Message
        });
    }
}
