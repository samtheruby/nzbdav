import { SettingsPage } from "~/components/ui";
import { Checkbox, Input, Select } from "~/components/ui/form";
import { type Dispatch, type SetStateAction } from "react";
import { isPositiveInteger } from "../usenet/usenet";

type RepairsSettingsProps = {
    config: Record<string, string>
    setNewConfig: Dispatch<SetStateAction<Record<string, string>>>
};

function isNonNegativeInteger(value: string) {
    const num = Number(value);
    return Number.isInteger(num) && num >= 0 && value.trim() === num.toString();
}

export function RepairsSettings({ config, setNewConfig }: RepairsSettingsProps) {
    const libraryDirConfig = config["media.library-dir"];
    const arrConfig = JSON.parse(config["arr.instances"]);
    const areArrInstancesConfigured =
        arrConfig.RadarrInstances.length > 0 ||
        arrConfig.SonarrInstances.length > 0;
    const canEnableRepairs = !!libraryDirConfig && areArrInstancesConfigured;
    const helpText = canEnableRepairs
        ? "When enabled, usenet items will be continuously monitored for health. Unhealthy items will be removed. If an unhealthy item is part of your Radarr/Sonarr library, a new search will be triggered to find a replacement."
        : "When enabled, usenet items will be continuously monitored for health. Unhealthy items will be removed and replaced. This setting can only be enabled once your Library-Directory and Radarr/Sonarr instances are configured.";
    const autoRemoveAfter = config["repair.auto-remove-after-failures"] ?? "0";
    const par2Enabled = config["repair.par2.enable"] === "true";
    const autoRemoveEnabled = isNonNegativeInteger(autoRemoveAfter) && Number(autoRemoveAfter) > 0;

    return (
        <SettingsPage>
            <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-base-content/80">
                    <Checkbox
                    id="enable-repairs-checkbox"
                    aria-describedby="enable-repairs-help"
                    checked={canEnableRepairs && config["repair.enable"] === "true"}
                    disabled={!canEnableRepairs}
                    onChange={e => setNewConfig({ ...config, "repair.enable": "" + e.target.checked })}  />
                    <span>{`Enable Background Repairs`}</span>
                </label>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="enable-repairs-help">
                    {helpText}
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="block text-sm font-medium text-base-content" htmlFor="healthcheck-concurrency-input">Health Check Concurrency</label>
                <Input
                    className={`w-full ${!isPositiveInteger(config["repair.healthcheck-concurrency"] || "50") ? "input-error" : ""}`}
                    type="text"
                    id="healthcheck-concurrency-input"
                    aria-describedby="healthcheck-concurrency-help"
                    placeholder="50"
                    value={config["repair.healthcheck-concurrency"] ?? ""}
                    onChange={e => setNewConfig({ ...config, "repair.healthcheck-concurrency": e.target.value })} />
                <p className="text-[11px] leading-relaxed text-base-content/45" id="healthcheck-concurrency-help">
                    The maximum number of concurrent NNTP connections used for health check STAT commands.
                    Lower values reduce connection pressure on your usenet providers during health checks.
                    Capped at your total provider pool size.
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="block text-sm font-medium text-base-content" htmlFor="healthcheck-depth-input">Health Check Depth</label>
                <Select
                    className="w-full"
                    id="healthcheck-depth-input"
                    aria-describedby="healthcheck-depth-help"
                    value={config["repair.healthcheck-depth"] ?? "standard"}
                    onChange={e => setNewConfig({ ...config, "repair.healthcheck-depth": e.target.value })}
                >
                    <option value="standard">Standard</option>
                    <option value="enhanced">Enhanced</option>
                    <option value="deep">Deep</option>
                    <option value="complete">Complete</option>
                </Select>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="healthcheck-depth-help">
                    How much of each file a health check verifies. Files up to 8000 segments are
                    checked in full, unless the aging option below is turned on. Above that, larger files
                    are sampled from the start, end, and evenly spaced points in between, so a big release
                    costs a bounded number of STAT commands. Deeper settings verify more of each file and
                    use more usenet traffic. Complete checks every segment.
                </p>
            </div>
            <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-base-content/80">
                    <Checkbox
                    id="healthcheck-aging-checkbox"
                    aria-describedby="healthcheck-aging-help"
                    checked={(config["repair.healthcheck-aging"] ?? "false") === "true"}
                    onChange={e => setNewConfig({ ...config, "repair.healthcheck-aging": "" + e.target.checked })}  />
                    <span>Check older releases less thoroughly</span>
                </label>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="healthcheck-aging-help">
                    Off by default. When enabled, coverage tapers for releases past their first year, on
                    the basis that a post which has already survived that long is less likely to break.
                    The taper stops at ten years. Useful for large libraries where most of the catalogue
                    is long-since posted and rechecking it in full costs more than it finds.
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="block text-sm font-medium text-base-content" htmlFor="auto-remove-after-failures-input">Auto-Remove After Streaming Failures</label>
                <Input
                    className={`w-full ${!isNonNegativeInteger(autoRemoveAfter || "0") ? "input-error" : ""}`}
                    type="text"
                    id="auto-remove-after-failures-input"
                    aria-describedby="auto-remove-after-failures-help"
                    placeholder="0"
                    value={autoRemoveAfter}
                    onChange={e => setNewConfig({ ...config, "repair.auto-remove-after-failures": e.target.value })} />
                <p className="text-[11px] leading-relaxed text-base-content/45" id="auto-remove-after-failures-help">
                    After this many streaming playback failures (missing articles or corrupt archives), urgent repair will
                    auto-remove the broken file. Set to 0 to disable (default). Example: 3 removes an
                    unlinked file on the third failure.
                </p>
            </div>
            <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-base-content/80">
                    <Checkbox
                    id="auto-remove-unlinked-only-checkbox"
                    aria-describedby="auto-remove-unlinked-only-help"
                    checked={(config["repair.auto-remove-unlinked-only"] ?? "true") === "true"}
                    disabled={!autoRemoveEnabled}
                    onChange={e => setNewConfig({ ...config, "repair.auto-remove-unlinked-only": "" + e.target.checked })}  />
                    <span>Auto-remove unlinked files only</span>
                </label>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="auto-remove-unlinked-only-help">
                    When enabled (default), library-linked files still go through Radarr/Sonarr
                    remove-and-search instead of silent delete. Disable for aggressive mode that
                    force-deletes linked files after the failure threshold.
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="block text-sm font-medium text-base-content" htmlFor="library-dir-input">Library Directory</label>
                <Input
                    className={'w-full'}
                    type="text"
                    id="library-dir-input"
                    aria-describedby="library-dir-help"
                    value={config["media.library-dir"]}
                    onChange={e => setNewConfig({ ...config, "media.library-dir": e.target.value })} />
                <p className="text-[11px] leading-relaxed text-base-content/45" id="library-dir-help">
                    The path to your organized media library that contains all your imported symlinks or *.strm files.
                    Make sure this path is visible to your NzbDAV container.
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-base-content/80">
                    <Checkbox
                    id="par2-enable-checkbox"
                    aria-describedby="par2-enable-help"
                    checked={par2Enabled}
                    onChange={e => setNewConfig({ ...config, "repair.par2.enable": "" + e.target.checked })}  />
                    <span>Repair from PAR2 recovery data</span>
                </label>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="par2-enable-help">
                    When a file fails its health check, try to rebuild the missing articles from the
                    release's PAR2 recovery volumes before asking Radarr/Sonarr for a replacement.
                    The rebuilt bytes are stored locally and served over the still-missing articles,
                    so the file streams normally afterwards. Off by default.
                </p>
            </div>
            {par2Enabled && (
                <>
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-base-content" htmlFor="par2-fallback-input">
                            When repair is not possible
                        </label>
                        <Select
                            className={'w-full'}
                            id="par2-fallback-input"
                            aria-describedby="par2-fallback-help"
                            value={config["repair.par2.fallback"] ?? "arr-research"}
                            onChange={e => setNewConfig({ ...config, "repair.par2.fallback": e.target.value })}>
                            <option value="arr-research">Ask Radarr/Sonarr for a replacement</option>
                            <option value="mark-only">Leave the file in place and flag it</option>
                            <option value="delete">Delete the file</option>
                        </Select>
                        <p className="text-[11px] leading-relaxed text-base-content/45" id="par2-fallback-help">
                            What to do when there is not enough recovery data to rebuild the file.
                            The default matches the behaviour you get with PAR2 repair turned off.
                        </p>
                    </div>
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-base-content" htmlFor="par2-max-storage-input">
                            Recovery Storage Budget (bytes)
                        </label>
                        <Input
                            className={`w-full ${!isNonNegativeInteger(config["repair.par2.max-storage-bytes"] || "0") ? "input-error" : ""}`}
                            type="text"
                            id="par2-max-storage-input"
                            aria-describedby="par2-max-storage-help"
                            value={config["repair.par2.max-storage-bytes"] ?? ""}
                            placeholder="0"
                            onChange={e => setNewConfig({ ...config, "repair.par2.max-storage-bytes": e.target.value })} />
                        <p className="text-[11px] leading-relaxed text-base-content/45" id="par2-max-storage-help">
                            Disk budget for rebuilt data. 0 means unlimited. When a new repair would
                            exceed the budget, the oldest repairs are given up first -- each one made
                            unplayable again, so those items are handed to Radarr/Sonarr for a fresh
                            search. A repair larger than the whole budget is refused outright.
                        </p>
                    </div>
                    <div className="space-y-2">
                        <label className="block text-sm font-medium text-base-content" htmlFor="par2-max-concurrent-input">
                            Simultaneous Repairs
                        </label>
                        <Input
                            className={`w-full ${!isPositiveInteger(config["repair.par2.max-concurrent"] || "1") ? "input-error" : ""}`}
                            type="text"
                            id="par2-max-concurrent-input"
                            aria-describedby="par2-max-concurrent-help"
                            value={config["repair.par2.max-concurrent"] ?? ""}
                            placeholder="1"
                            onChange={e => setNewConfig({ ...config, "repair.par2.max-concurrent": e.target.value })} />
                        <p className="text-[11px] leading-relaxed text-base-content/45" id="par2-max-concurrent-help">
                            How many repairs may run at once. Each one holds usenet connections open
                            while it downloads recovery data, so raising this competes with streaming.
                        </p>
                    </div>
                </>
            )}
        </SettingsPage>
    );
}

export function isRepairsSettingsUpdated(config: Record<string, string>, newConfig: Record<string, string>) {
    return config["repair.enable"] !== newConfig["repair.enable"]
        || config["repair.healthcheck-concurrency"] !== newConfig["repair.healthcheck-concurrency"]
        || config["repair.healthcheck-depth"] !== newConfig["repair.healthcheck-depth"]
        || config["repair.healthcheck-aging"] !== newConfig["repair.healthcheck-aging"]
        || config["repair.auto-remove-after-failures"] !== newConfig["repair.auto-remove-after-failures"]
        || config["repair.auto-remove-unlinked-only"] !== newConfig["repair.auto-remove-unlinked-only"]
        || config["media.library-dir"] !== newConfig["media.library-dir"]
        || config["repair.par2.enable"] !== newConfig["repair.par2.enable"]
        || config["repair.par2.fallback"] !== newConfig["repair.par2.fallback"]
        || config["repair.par2.max-storage-bytes"] !== newConfig["repair.par2.max-storage-bytes"]
        || config["repair.par2.max-concurrent"] !== newConfig["repair.par2.max-concurrent"];
}

export function isRepairsSettingsValid(newConfig: Record<string, string>) {
    const concurrency = newConfig["repair.healthcheck-concurrency"];
    const autoRemove = newConfig["repair.auto-remove-after-failures"];
    const concurrencyOk = concurrency === undefined || concurrency === "" || isPositiveInteger(concurrency);
    const autoRemoveOk = autoRemove === undefined || autoRemove === "" || isNonNegativeInteger(autoRemove);
    const par2Storage = newConfig["repair.par2.max-storage-bytes"];
    const par2Concurrent = newConfig["repair.par2.max-concurrent"];
    const par2StorageOk = par2Storage === undefined || par2Storage === "" || isNonNegativeInteger(par2Storage);
    const par2ConcurrentOk = par2Concurrent === undefined || par2Concurrent === "" || isPositiveInteger(par2Concurrent);
    return concurrencyOk && autoRemoveOk && par2StorageOk && par2ConcurrentOk;
}
