import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Wallet } from 'lucide-react';
import StudentShell from '../components/student/StudentShell';
import { Panel, Pill } from '../components/student/parts';
import { useAuth } from '../context/AuthContext';
import { getMyPayments } from '../services/api';
import { fmtDateTime } from '../utils/admission';
import { formatINR } from '../utils/college';

export default function MyPaymentsPage() {
  const { user } = useAuth();
  const [rows, setRows] = useState(null);
  useEffect(() => { if (user) getMyPayments().then((r) => setRows(r?.payments || [])); }, [user]);

  return (
    <StudentShell active="/my/payments">
      <h1 className="text-[24px] font-extrabold text-[#0b1f4f]">Payments</h1>
      <p className="text-[13px] text-slate-500 mb-4">Your admission fee payments and receipts</p>
      <Panel>
        {rows === null && <div className="h-24 rounded-lg bg-slate-100 animate-pulse" />}
        {rows && rows.length === 0 && (
          <div className="py-12 text-center"><span className="w-12 h-12 rounded-full bg-blue-50 text-[#0b4bd6] flex items-center justify-center mx-auto"><Wallet className="w-6 h-6" /></span>
            <p className="mt-3 text-sm text-slate-500">No payments yet. Payments open once you accept an admission offer.</p><Link to="/my/applications" className="mt-3 inline-block text-sm font-bold text-[#0b4bd6]">View my applications</Link></div>
        )}
        {rows && rows.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-[12.5px]">
              <thead className="text-left text-[11px] text-slate-500"><tr><th className="py-2">Date</th><th>College</th><th>Receipt</th><th>Paid via</th><th>Status</th><th className="text-right">Amount</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5">{fmtDateTime(p.paidAt || p.createdAt)}</td>
                    <td><Link to={`/my/applications/${p.applicationId}/admission`} className="font-semibold text-[#0b4bd6] hover:underline">{p.college}</Link><div className="text-[10.5px] text-slate-400">{p.applicationNumber}</div></td>
                    <td>{p.receiptNumber || '—'}</td><td>{p.instrument || p.method}</td>
                    <td><Pill tone={p.status === 'Success' ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'}>{p.status}</Pill></td>
                    <td className="text-right font-bold">{formatINR(p.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </StudentShell>
  );
}
