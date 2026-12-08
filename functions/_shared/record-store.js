export async function ensureRecords(db){await db.batch([
 db.prepare(`CREATE TABLE IF NOT EXISTS cee_record_management(kind TEXT NOT NULL,record_id TEXT NOT NULL,is_test INTEGER NOT NULL DEFAULT 0,state TEXT NOT NULL DEFAULT 'active',updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(kind,record_id))`),
 db.prepare(`CREATE TABLE IF NOT EXISTS cee_record_audit(id INTEGER PRIMARY KEY AUTOINCREMENT,kind TEXT NOT NULL,record_id TEXT NOT NULL,action TEXT NOT NULL,created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP)`)
]);}
export function normalOrderWhere(){return `NOT EXISTS (SELECT 1 FROM cee_record_management m WHERE m.kind='order' AND m.record_id=orders.id AND m.state IN ('archived','trash') AND NOT (orders.payment_status='paid' AND m.is_test=0 AND orders.fulfilment_status NOT IN ('delivered','cancelled'))) `;}
export function normalAppointmentWhere(){return `NOT EXISTS (SELECT 1 FROM cee_record_management m WHERE m.kind='appointment' AND m.record_id=appointments.id AND m.state IN ('archived','trash'))`;}
export function realOrderWhere(){return `NOT EXISTS (SELECT 1 FROM cee_record_management m WHERE m.kind='order' AND m.record_id=orders.id AND m.is_test=1)`;}
export function canTrash(kind,row,meta){return kind==='order'?Boolean(meta.is_test)&&row.payment_status!=='paid'&&!row.payment_reference:['declined','cancelled'].includes(row.status);}
