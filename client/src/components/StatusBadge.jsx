const styles = { Applied: 'blue', Interview: 'violet', Offer: 'green', Rejected: 'red' };
export default function StatusBadge({ status }) { return <span className={`status-badge ${styles[status] || 'blue'}`}>{status}</span>; }
