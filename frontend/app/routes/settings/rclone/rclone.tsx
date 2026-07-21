import { Button } from "~/components/ui/button";
import { Spinner } from "~/components/ui/feedback";
import { SettingsPage } from "~/components/ui";
import { Checkbox, Input, Select } from "~/components/ui/form";
import { Icon } from "~/components/ui/icon";
import { type Dispatch, type SetStateAction, useState, useCallback, useEffect } from "react";
import { isMaskedSecret } from "~/utils/config-mask";

type RcloneSettingsProps = {
    config: Record<string, string>
    setNewConfig: Dispatch<SetStateAction<Record<string, string>>>
};

const embeddedMountKeys = [
    "rclone.embedded-mount-enabled",
    "rclone.mount-dir",
    "rclone.vfs-cache-mode",
    "rclone.vfs-cache-max-size",
    "rclone.vfs-cache-max-age",
    "rclone.buffer-size",
    "rclone.vfs-read-ahead",
    "rclone.dir-cache-time",
    "rclone.log-level",
    "rclone.extra-flags",
];

type MountStatus = {
    enabled: boolean,
    running: boolean,
    pid?: number | null,
    startedAtUtc?: string | null,
    lastError?: string | null,
};

function MountStatusBadge() {
    const [status, setStatus] = useState<MountStatus | null>(null);

    useEffect(() => {
        let cancelled = false;
        const poll = async () => {
            try {
                const response = await fetch('/api/rclone-mount-status');
                const result = await response.json();
                if (!cancelled) setStatus(result);
            } catch {
                if (!cancelled) setStatus(null);
            }
        };
        poll();
        const timer = setInterval(poll, 5000);
        return () => { cancelled = true; clearInterval(timer); };
    }, []);

    if (!status) return null;

    const tone = status.running
        ? "bg-success/15 text-success"
        : status.lastError
            ? "bg-error/15 text-error"
            : "bg-base-content/10 text-base-content/60";
    const label = status.running
        ? `Running (pid ${status.pid})`
        : status.lastError
            ? "Error"
            : "Starting…";

    return (
        <div className="space-y-1">
            <span className={`inline-block rounded px-2 py-1 text-xs font-medium ${tone}`}>
                Mount: {label}
            </span>
            {status.lastError && (
                <p className="text-[11px] leading-relaxed text-error/80">{status.lastError}</p>
            )}
        </div>
    );
}

type TextSettingProps = {
    id: string,
    label: string,
    value?: string,
    placeholder: string,
    help: string,
    onChange: (value: string) => void,
};

function TextSetting({ id, label, value, placeholder, help, onChange }: TextSettingProps) {
    return (
        <div className="space-y-2">
            <label className="block text-sm font-medium text-base-content" htmlFor={`${id}-input`}>{label}</label>
            <Input
                className={'w-full'}
                type="text"
                id={`${id}-input`}
                aria-describedby={`${id}-help`}
                value={value ?? ''}
                placeholder={placeholder}
                onChange={e => onChange(e.target.value)} />
            <p className="text-[11px] leading-relaxed text-base-content/45" id={`${id}-help`}>{help}</p>
        </div>
    );
}

type SelectSettingProps = {
    id: string,
    label: string,
    value?: string,
    options: string[],
    help: string,
    onChange: (value: string) => void,
};

function SelectSetting({ id, label, value, options, help, onChange }: SelectSettingProps) {
    return (
        <div className="space-y-2">
            <label className="block text-sm font-medium text-base-content" htmlFor={`${id}-input`}>{label}</label>
            <Select
                className={'w-full'}
                id={`${id}-input`}
                aria-describedby={`${id}-help`}
                value={value ?? options[0]}
                onChange={e => onChange(e.target.value)}>
                {options.map(o => <option key={o} value={o}>{o}</option>)}
            </Select>
            <p className="text-[11px] leading-relaxed text-base-content/45" id={`${id}-help`}>{help}</p>
        </div>
    );
}

export function RcloneSettings({ config, setNewConfig }: RcloneSettingsProps) {
    const [connectionState, setConnectionState] = useState<'idle' | 'testing' | 'success' | 'error'>('idle');

    useEffect(() => {
        setConnectionState('idle');
    }, [config["rclone.host"], config["rclone.user"], config["rclone.pass"]]);

    const testConnection = useCallback(async () => {
        const host = config["rclone.host"];
        if (!host?.trim() || isMaskedSecret(config["rclone.pass"])) {
            return;
        }

        setConnectionState('testing');

        try {
            const formData = new FormData();
            formData.append('host', host);
            formData.append('user', config["rclone.user"] ?? '');
            formData.append('pass', config["rclone.pass"] ?? '');

            const response = await fetch('/api/test-rclone-connection', {
                method: 'POST',
                body: formData
            });

            const result = await response.json();

            if (result.status && result.connected) {
                setConnectionState('success');
            } else {
                setConnectionState('error');
            }
        } catch (error) {
            setConnectionState('error');
        }
    }, [config]);

    const embeddedEnabled = config["rclone.embedded-mount-enabled"] === "true";
    const set = useCallback(
        (key: string, value: string) => setNewConfig({ ...config, [key]: value }),
        [config, setNewConfig]);

    return (
        <SettingsPage>
            <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-base-content/80">
                    <Checkbox
                    id="rclone-embedded-mount-checkbox"
                    aria-describedby="rclone-embedded-mount-help"
                    checked={embeddedEnabled}
                    onChange={e => set("rclone.embedded-mount-enabled", "" + e.target.checked)} />
                    <span>{`Enable Embedded Rclone Mount`}</span>
                </label>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="rclone-embedded-mount-help">
                    Run rclone inside this container instead of a separate sidecar. Requires the
                    container to be started with FUSE privileges
                    (<code>--cap-add SYS_ADMIN --device /dev/fuse --security-opt apparmor:unconfined</code>),
                    a shared mount (e.g. <code>/mnt:/mnt:rshared</code>), and the
                    <code> WEBDAV_PASSWORD</code> env var set to your plaintext WebDAV password so
                    the mount can authenticate. While enabled, that env var is the single source
                    for the WebDAV password — the password field on the WebDAV tab is ignored.
                </p>
            </div>

            {embeddedEnabled && (
                <>
                    <hr />
                    <MountStatusBadge />
                    <hr />
                    <TextSetting
                        id="rclone-mount-dir"
                        label="Mount Directory"
                        value={config["rclone.mount-dir"]}
                        placeholder="/mnt/nzbdav"
                        onChange={v => set("rclone.mount-dir", v)}
                        help="Where the WebDAV is mounted on the filesystem. Shared with the SABnzbd mount directory setting. Must be an absolute path other than /." />
                    <hr />
                    <SelectSetting
                        id="rclone-vfs-cache-mode"
                        label="VFS Cache Mode"
                        value={config["rclone.vfs-cache-mode"]}
                        options={["off", "minimal", "writes", "full"]}
                        onChange={v => set("rclone.vfs-cache-mode", v)}
                        help="'full' is required for seeking and proper streaming." />
                    <hr />
                    <TextSetting
                        id="rclone-vfs-cache-max-size"
                        label="VFS Cache Max Size"
                        value={config["rclone.vfs-cache-max-size"]}
                        placeholder="20G"
                        onChange={v => set("rclone.vfs-cache-max-size", v)}
                        help="Max local disk used by the cache. Adjust to your storage." />
                    <hr />
                    <TextSetting
                        id="rclone-vfs-cache-max-age"
                        label="VFS Cache Max Age"
                        value={config["rclone.vfs-cache-max-age"]}
                        placeholder="24h"
                        onChange={v => set("rclone.vfs-cache-max-age", v)}
                        help="How long cached data is kept." />
                    <hr />
                    <TextSetting
                        id="rclone-buffer-size"
                        label="Buffer Size"
                        value={config["rclone.buffer-size"]}
                        placeholder="0M"
                        onChange={v => set("rclone.buffer-size", v)}
                        help="In-memory read buffer per open file. 0M is recommended for streaming." />
                    <hr />
                    <TextSetting
                        id="rclone-vfs-read-ahead"
                        label="VFS Read Ahead"
                        value={config["rclone.vfs-read-ahead"]}
                        placeholder="512M"
                        onChange={v => set("rclone.vfs-read-ahead", v)}
                        help="How far ahead of the read position rclone pre-fetches." />
                    <hr />
                    <TextSetting
                        id="rclone-dir-cache-time"
                        label="Directory Cache Time"
                        value={config["rclone.dir-cache-time"]}
                        placeholder="20s"
                        onChange={v => set("rclone.dir-cache-time", v)}
                        help="How long directory listings are cached. Can be raised when RC notifications are enabled." />
                    <hr />
                    <SelectSetting
                        id="rclone-log-level"
                        label="Log Level"
                        value={config["rclone.log-level"]}
                        options={["ERROR", "NOTICE", "INFO", "DEBUG"]}
                        onChange={v => set("rclone.log-level", v)}
                        help="Verbosity of the embedded rclone process's logs." />
                    <hr />
                    <TextSetting
                        id="rclone-extra-flags"
                        label="Additional Flags"
                        value={config["rclone.extra-flags"]}
                        placeholder="--vfs-read-chunk-size=128M"
                        onChange={v => set("rclone.extra-flags", v)}
                        help="Advanced. Whitespace-separated flags appended last, so they override the managed defaults above." />
                </>
            )}

            <hr />
            <div className="space-y-2">
                <label className="flex items-center gap-2 text-sm text-base-content/80">
                    <Checkbox
                    id="rclone-rc-enabled-checkbox"
                    aria-describedby="rclone-rc-enabled-help"
                    checked={config["rclone.rc-enabled"] === "true"}
                    onChange={e => setNewConfig({ ...config, "rclone.rc-enabled": "" + e.target.checked })}  />
                    <span>{`Enable Rclone RC Server Notifications`}</span>
                </label>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="rclone-rc-enabled-help">
                    When enabled, NzbDAV will automatically notify your rclone mount via the RC API whenever files are added or removed on the webdav. This allows setting a high dir-cache-time setting on Rclone.
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="block text-sm font-medium text-base-content" htmlFor="rclone-host-input">Rclone Server Host</label>
                <div className="flex w-full">
                    <Input
                        type="text"
                        id="rclone-host-input"
                        aria-describedby="rclone-host-help"
                        placeholder="http://localhost:5572"
                        value={config["rclone.host"]}
                        onChange={e => setNewConfig({ ...config, "rclone.host": e.target.value })} />
                    {config["rclone.host"]?.trim() && !isMaskedSecret(config["rclone.pass"]) && (
                        <Button
                            variant={connectionState === 'success' ? 'success' :
                                connectionState === 'error' ? 'danger' : 'secondary'}
                            onClick={testConnection}
                            disabled={connectionState === 'testing'}
                            className={'shrink-0'}
                        >
                            {
                                connectionState === 'testing' ? (
                                    <Spinner />
                                ) : connectionState === 'success' ? (
                                    <Icon name="check" className="!text-[18px]" />
                                ) : connectionState === 'error' ? (
                                    <Icon name="close" className="!text-[18px]" />
                                ) : (
                                    'Test Conn'
                                )
                            }
                        </Button>
                    )}
                </div>
                <p className="text-[11px] leading-relaxed text-base-content/45" id="rclone-host-help">
                    The host address of the rclone RC API.
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="block text-sm font-medium text-base-content" htmlFor="rclone-user-input">Rclone Server User</label>
                <Input
                    className={'w-full'}
                    type="text"
                    id="rclone-user-input"
                    aria-describedby="rclone-user-help"
                    value={config["rclone.user"]}
                    onChange={e => setNewConfig({ ...config, "rclone.user": e.target.value })} />
                <p className="text-[11px] leading-relaxed text-base-content/45" id="rclone-user-help">
                    The username for authenticating to the rclone RC API. This field is optional.
                </p>
            </div>
            <hr />
            <div className="space-y-2">
                <label className="block text-sm font-medium text-base-content" htmlFor="rclone-pass-input">Rclone Server Password</label>
                <Input
                    className={'w-full'}
                    type="password"
                    id="rclone-pass-input"
                    aria-describedby="rclone-pass-help"
                    value={config["rclone.pass"]}
                    onChange={e => setNewConfig({ ...config, "rclone.pass": e.target.value })} />
                <p className="text-[11px] leading-relaxed text-base-content/45" id="rclone-pass-help">
                    The password for authenticating to the rclone RC API. This field is optional.
                </p>
            </div>
        </SettingsPage>
    );
}

export function isRcloneSettingsUpdated(config: Record<string, string>, newConfig: Record<string, string>) {
    return config["rclone.rc-enabled"] !== newConfig["rclone.rc-enabled"]
        || config["rclone.host"] !== newConfig["rclone.host"]
        || config["rclone.user"] !== newConfig["rclone.user"]
        || config["rclone.pass"] !== newConfig["rclone.pass"]
        || embeddedMountKeys.some(key => config[key] !== newConfig[key]);
}
