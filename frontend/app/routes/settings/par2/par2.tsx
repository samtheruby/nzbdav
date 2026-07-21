import { Form } from "react-bootstrap";
import styles from "./par2.module.css"
import { type Dispatch, type SetStateAction } from "react";

const enableKey = "repair.par2.enable";
const fallbackKey = "repair.par2.fallback";
const storagePathKey = "repair.par2.storage-path";
const maxStorageBytesKey = "repair.par2.max-storage-bytes";
const keepPar2Key = "repair.par2.keep-par2";
const maxConcurrentKey = "repair.par2.max-concurrent";

const settingKeys = [
    enableKey,
    fallbackKey,
    storagePathKey,
    maxStorageBytesKey,
    keepPar2Key,
    maxConcurrentKey,
];

type Par2SettingsProps = {
    config: Record<string, string>
    setNewConfig: Dispatch<SetStateAction<Record<string, string>>>
};

export function Par2Settings({ config, setNewConfig }: Par2SettingsProps) {
    const isEnabled = config[enableKey] === "true";

    return (
        <div className={styles.container}>
            <Form.Group>
                <Form.Check
                    className={styles.input}
                    type="checkbox"
                    id="enable-par2-repair-checkbox"
                    aria-describedby="enable-par2-repair-help"
                    label="Enable PAR2 Repair"
                    checked={isEnabled}
                    onChange={e => setNewConfig({ ...config, [enableKey]: "" + e.target.checked })} />
                <Form.Text id="enable-par2-repair-help" muted>
                    When enabled, an item with missing usenet articles is repaired from its
                    PAR2 recovery volumes before anything else is tried. Repaired data is
                    stored locally and streamed in place of the missing articles.
                    This has no effect unless Background Repairs are also enabled.
                </Form.Text>
            </Form.Group>
            <hr />
            <Form.Group>
                <Form.Label htmlFor="par2-fallback-select">When Repair Is Not Possible</Form.Label>
                <Form.Select
                    className={styles.input}
                    id="par2-fallback-select"
                    aria-describedby="par2-fallback-help"
                    disabled={!isEnabled}
                    value={config[fallbackKey]}
                    onChange={e => setNewConfig({ ...config, [fallbackKey]: e.target.value })}>
                    <option value="arr-research">Remove and search for a replacement</option>
                    <option value="mark-only">Leave in place and only mark it unhealthy</option>
                    <option value="delete">Delete without searching for a replacement</option>
                </Form.Select>
                <Form.Text id="par2-fallback-help" muted>
                    What to do when there are not enough recovery blocks to rebuild the
                    missing data. Removing and searching for a replacement is the existing
                    behaviour.
                </Form.Text>
            </Form.Group>
            <hr />
            <Form.Group>
                <Form.Label htmlFor="par2-max-concurrent-input">Max Simultaneous Repairs</Form.Label>
                <Form.Control
                    className={styles.input}
                    type="number"
                    min={1}
                    id="par2-max-concurrent-input"
                    aria-describedby="par2-max-concurrent-help"
                    disabled={!isEnabled}
                    value={config[maxConcurrentKey]}
                    onChange={e => setNewConfig({ ...config, [maxConcurrentKey]: e.target.value })} />
                <Form.Text id="par2-max-concurrent-help" muted>
                    Each repair downloads recovery volumes and holds usenet connections open
                    while it runs. Raise this only if you have connections to spare.
                </Form.Text>
            </Form.Group>
            <hr />
            <Form.Group>
                <Form.Label htmlFor="par2-max-storage-input">Recovered Data Limit (bytes)</Form.Label>
                <Form.Control
                    className={styles.input}
                    type="number"
                    min={0}
                    id="par2-max-storage-input"
                    aria-describedby="par2-max-storage-help"
                    disabled={!isEnabled}
                    value={config[maxStorageBytesKey]}
                    onChange={e => setNewConfig({ ...config, [maxStorageBytesKey]: e.target.value })} />
                <Form.Text id="par2-max-storage-help" muted>
                    Total disk budget for repaired data across all items. Set to 0 for no limit.
                </Form.Text>
            </Form.Group>
            <hr />
            <Form.Group>
                <Form.Label htmlFor="par2-storage-path-input">Recovered Data Location</Form.Label>
                <Form.Control
                    className={styles.input}
                    type="text"
                    id="par2-storage-path-input"
                    aria-describedby="par2-storage-path-help"
                    placeholder="Stored alongside NzbDAV's other blobs"
                    disabled
                    value={config[storagePathKey]}
                    onChange={e => setNewConfig({ ...config, [storagePathKey]: e.target.value })} />
                <Form.Text id="par2-storage-path-help" muted>
                    Not yet supported. Repaired data is stored alongside the rest of NzbDAV's
                    blob storage, and a custom location will be enabled in a future release.
                </Form.Text>
            </Form.Group>
            <hr />
            <Form.Group>
                <Form.Check
                    className={styles.input}
                    type="checkbox"
                    id="par2-keep-volumes-checkbox"
                    aria-describedby="par2-keep-volumes-help"
                    label="Keep Downloaded Recovery Volumes"
                    checked={config[keepPar2Key] === "true"}
                    disabled={!isEnabled}
                    onChange={e => setNewConfig({ ...config, [keepPar2Key]: "" + e.target.checked })} />
                <Form.Text id="par2-keep-volumes-help" muted>
                    Uses more disk, but makes a second repair of the same item faster if it
                    loses more articles later. Off by default, since the volumes can always
                    be downloaded again.
                </Form.Text>
            </Form.Group>
        </div>
    );
}

export function isPar2SettingsUpdated(config: Record<string, string>, newConfig: Record<string, string>) {
    return settingKeys.some(key => config[key] !== newConfig[key]);
}
