import { Table, Badge, Button } from "react-bootstrap";
import type { HealthCheckQueueItem } from "~/clients/backend-client.server";
import styles from "./health-table.module.css";
import { Truncate } from "~/routes/queue/components/truncate/truncate";
import { StatusBadge } from "~/routes/queue/components/status-badge/status-badge";
import { useCallback, useState } from "react";

export type HealthTableProps = {
    isEnabled: boolean,
    healthCheckItems: HealthCheckQueueItem[],
}

export function HealthTable({ isEnabled, healthCheckItems }: HealthTableProps) {

    return (
        <div className={styles.container}>
            <div className={styles.header}>
                <h3 className={styles.title}>Schedule</h3>
                <div className={styles.count}>
                    Only {healthCheckItems.length} shown
                </div>
            </div>

            {!isEnabled ? (
                <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>🩺💙💪</div>
                    <div className={styles.emptyTitle}>Enable Repairs In Settings</div>
                    <div className={styles.emptyDescription}>
                        Once you enable repairs, all mounted usenet files will be queued for continuous health monitoring
                    </div>
                </div>
            ) : healthCheckItems.length === 0 ? (
                <div className={styles.emptyState}>
                    <div className={styles.emptyIcon}>🩺💙💪</div>
                    <div className={styles.emptyTitle}>No Items To Health-Check</div>
                    <div className={styles.emptyDescription}>
                        Once you begin processing nzbs, the mounted usenet files will be queued for continuous health monitoring
                    </div>
                </div>
            ) : (
                <div className={styles.tableContainer}>
                    <Table className={styles.table} responsive>
                        <thead className={styles.desktop}>
                            <tr>
                                <th>Name</th>
                                <th className={styles.desktop}>Created</th>
                                <th className={styles.desktop}>Last Check</th>
                                <th className={styles.desktop}>Next Check</th>
                                <th className={styles.desktop}>Repair</th>
                            </tr>
                        </thead>
                        <tbody>
                            {healthCheckItems.map(item => (
                                <tr key={item.id} className={styles.tableRow}>
                                    <td className={styles.nameCell}>
                                        <div className={styles.nameContainer}>
                                            <div className={styles.name}><Truncate>{item.name}</Truncate></div>
                                            <div className={styles.path}><Truncate>{item.path}</Truncate></div>
                                            <div className={styles.mobile}>
                                                <DateDetailsTable item={item} />
                                            </div>
                                        </div>
                                    </td>
                                    <td className={`${styles.dateCell} ${styles.desktop}`}>
                                        {formatDateBadge(item.releaseDate, 'Unknown', 'info')}
                                    </td>
                                    <td className={`${styles.dateCell} ${styles.desktop}`}>
                                        {formatDateBadge(item.lastHealthCheck, 'Never', 'warning')}
                                    </td>
                                    <td className={`${styles.dateCell} ${styles.desktop}`}>
                                        {item.progress > 0
                                            ? <StatusBadge status="health-checking" className={styles.dateBadge} percentage={item.progress.toString()} />
                                            : formatDateBadge(item.nextHealthCheck, 'ASAP', 'success')
                                        }
                                    </td>
                                    <td className={`${styles.dateCell} ${styles.desktop}`}>
                                        <RepairButton davItemId={item.id} />
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </Table>
                </div>
            )}
        </div>
    );
}

/// Runs a PAR2 repair against one item on demand, so an operator can retry an item
/// that previously came back Infeasible without waiting for its next health check.
function RepairButton({ davItemId }: { davItemId: string }) {
    const [isRepairing, setIsRepairing] = useState(false);
    const [outcome, setOutcome] = useState<string | null>(null);

    const onRepair = useCallback(async () => {
        setIsRepairing(true);
        setOutcome(null);
        try {
            const response = await fetch(`/api/repair-item?davItemId=${encodeURIComponent(davItemId)}`, {
                method: "POST"
            });
            const body = await response.json();
            setOutcome(response.ok ? body.outcome : (body.error ?? "Failed"));
        } catch {
            setOutcome("Failed");
        } finally {
            setIsRepairing(false);
        }
    }, [davItemId]);

    if (outcome !== null) {
        return (
            <Badge bg={outcome === "Repaired" ? "success" : "secondary"} className={styles.dateBadge}>
                {outcome}
            </Badge>
        );
    }

    return (
        <Button
            size="sm"
            variant="outline-secondary"
            disabled={isRepairing}
            onClick={onRepair}>
            {isRepairing ? "Repairing..." : "Repair"}
        </Button>
    );
}

function DateDetailsTable({ item }: { item: HealthCheckQueueItem }) {
    return (
        <div className={styles.dateDetailsTable}>
            <div className={styles.dateDetailsRow}>
                <div className={styles.dateDetailsLabel}>Created</div>
                <div className={styles.dateDetailsValue}>
                    {formatDateBadge(item.releaseDate, 'Unknown', 'info')}
                </div>
            </div>
            <div className={styles.dateDetailsRow}>
                <div className={styles.dateDetailsLabel}>Last Health Check</div>
                <div className={styles.dateDetailsValue}>
                    {formatDateBadge(item.lastHealthCheck, 'Never', 'warning')}
                </div>
            </div>
            <div className={styles.dateDetailsRow}>
                <div className={styles.dateDetailsLabel}>Next Health Check</div>
                <div className={styles.dateDetailsValue}>
                    {item.progress > 0
                        ? <StatusBadge status="health-checking" className={styles.dateBadge} percentage={item.progress.toString()} />
                        : formatDateBadge(item.nextHealthCheck, 'ASAP', 'success')
                    }
                </div>
            </div>
        </div>
    );
}

function formatDate(dateString: string | null, fallback: string) {
    try {
        if (!dateString) return fallback;
        const now = new Date();
        const datetime = new Date(dateString);
        return isSameDate(datetime, now)
            ? datetime.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
            : datetime.toLocaleDateString();
    } catch {
        return 'Unknown';
    }
};

function formatDateBadge(dateString: string | null, fallback: string, variant: 'info' | 'warning' | 'success') {
    const dateText = formatDate(dateString, fallback);
    return <Badge bg={variant} className={styles.dateBadge}>{dateText}</Badge>;
};

function isSameDate(one: Date, two: Date) {
    return (
        one.getFullYear() === two.getFullYear() &&
        one.getMonth() === two.getMonth() &&
        one.getDate() === two.getDate()
    );
}