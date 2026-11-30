import React, { useEffect, useState } from 'react';
import { X, Plus, Trash2, ArrowUp, ArrowDown, Eye, PencilLine, ExternalLink } from 'lucide-react';
import { getCollegeBySlug, createCollege, updateCollege } from '../../services/api';
import RichText from '../RichText';
import { EDITABLE_SECTION_TABS, formatFeeShort } from '../../utils/college';

const EMPTY = {
  name: '', shortName: '', slug: '', city: '', state: '', country: 'India', address: '',
  universityType: 'Private', establishedYear: '', website: '', email: '', phone: '',
  logoUrl: '', bannerUrl: '', brochureUrl: '',
  approvalsText: '', score: '', rating: '', reviewCount: '', nirfRanking: '', rankingText: '',
  topCourseName: '', topCourseFee: '', averagePackage: '', highestPackage: '',
  isFeatured: true, displayOrder: '', status: 'active', overview: '',
  latestUpdates: [], sections: {}, galleryImages: [],
};

const NUMERIC = ['establishedYear', 'score', 'rating', 'reviewCount', 'nirfRanking', 'topCourseFee', 'displayOrder'];

const EDITOR_TABS = [
  { id: 'basic', label: 'Basic Info' },
  { id: 'card', label: 'Home Card & Stats' },
  { id: 'updates', label: 'Latest Updates' },
  { id: 'sections', label: 'Page Tabs Content' },
  { id: 'gallery', label: 'Gallery' },
];

const FORMAT_HELP = `## Heading
### Sub-heading
Normal paragraph text. **Bold text** and [link](https://example.com)

- Bullet point
- Another point

| Course | Duration | Fees |
| B.Tech | 4 Years | ₹9 Lacs |`;

const inputCls = 'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm focus:bg-white focus:border-[#1a56db] focus:outline-hidden';

function Field({ label, hint, children, className = '' }) {
  return (
    <label className={`block ${className}`}>
      <span className="block text-xs font-bold text-slate-700 mb-1">{label}</span>
      {children}
      {hint && <span className="block text-[11px] text-slate-400 mt-1">{hint}</span>}
    </label>
  );
}

export default function CollegeEditor({ college, onClose, onSaved }) {
  const isEdit = Boolean(college?.id);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(isEdit);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [tab, setTab] = useState('basic');
  const [sectionKey, setSectionKey] = useState(EDITABLE_SECTION_TABS[0].id);
  const [preview, setPreview] = useState(false);
  const [newImage, setNewImage] = useState('');

  // Load the full record (list rows don't include sections/updates/gallery).
  useEffect(() => {
    if (!isEdit) return;
    let alive = true;
    getCollegeBySlug(college.slug).then((res) => {
      if (!alive) return;
      const c = res?.college || college;
      const next = { ...EMPTY };
      Object.keys(EMPTY).forEach((k) => {
        if (c[k] !== undefined && c[k] !== null) next[k] = c[k];
      });
      next.latestUpdates = Array.isArray(c.latestUpdates) ? c.latestUpdates : [];
      next.galleryImages = Array.isArray(c.galleryImages) ? c.galleryImages : [];
      next.sections = c.sections && typeof c.sections === 'object' ? c.sections : {};
      setForm(next);
      setLoading(false);
    });
    return () => { alive = false; };
  }, [isEdit, college]);

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value }));

  // ---- Latest updates
  const setUpdate = (i, k, v) => setForm((f) => ({ ...f, latestUpdates: f.latestUpdates.map((u, j) => (j === i ? { ...u, [k]: v } : u)) }));
  const addUpdate = () => setForm((f) => ({ ...f, latestUpdates: [{ date: new Date().toISOString().slice(0, 10), text: '', link: '' }, ...f.latestUpdates] }));
  const removeUpdate = (i) => setForm((f) => ({ ...f, latestUpdates: f.latestUpdates.filter((_, j) => j !== i) }));
  const moveUpdate = (i, d) => setForm((f) => {
    const arr = [...f.latestUpdates];
    const j = i + d;
    if (j < 0 || j >= arr.length) return f;
    [arr[i], arr[j]] = [arr[j], arr[i]];
    return { ...f, latestUpdates: arr };
  });

  // ---- Gallery
  const addImage = () => {
    const url = newImage.trim();
    if (!/^https?:\/\//i.test(url)) { setError('Gallery image must be a full http(s) URL'); return; }
    setForm((f) => ({ ...f, galleryImages: [...f.galleryImages, url] }));
    setNewImage('');
    setError('');
  };
  const removeImage = (i) => setForm((f) => ({ ...f, galleryImages: f.galleryImages.filter((_, j) => j !== i) }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!form.name.trim() || !form.city.trim() || !form.state.trim()) {
      setTab('basic');
      setError('Name, city and state are required.');
      return;
    }
    const payload = { ...form };
    NUMERIC.forEach((k) => {
      payload[k] = payload[k] === '' || payload[k] === null ? null : Number(payload[k]);
    });
    if (!payload.slug) delete payload.slug;
    payload.latestUpdates = form.latestUpdates.filter((u) => u.text?.trim());
    // drop empty sections
    payload.sections = Object.fromEntries(Object.entries(form.sections).filter(([, v]) => v && v.trim()));

    setSaving(true);
    const res = isEdit ? await updateCollege(college.id, payload) : await createCollege(payload);
    setSaving(false);
    if (res?.success) onSaved?.(res.college);
    else setError(res?.message || 'Failed to save college');
  };

  const sectionText = form.sections[sectionKey] || '';
  const filledCount = EDITABLE_SECTION_TABS.filter((t) => (form.sections[t.id] || '').trim()).length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-slate-900/60 backdrop-blur-xs">
      <form onSubmit={submit} className="bg-white rounded-2xl w-full max-w-5xl h-[92vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-6 py-4 border-b border-slate-100">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-slate-900 truncate">{isEdit ? `Edit: ${college.name}` : 'Onboard New College'}</h3>
            {isEdit && (
              <a href={`/colleges/${form.slug || college.slug}`} target="_blank" rel="noreferrer" className="text-xs text-[#1a56db] hover:underline inline-flex items-center gap-1">
                View live page <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <button type="button" onClick={onClose} className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100" aria-label="Close">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex gap-1 px-4 border-b border-slate-100 overflow-x-auto hide-scrollbar">
          {EDITOR_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`px-3 py-3 text-xs font-bold whitespace-nowrap border-b-2 -mb-px ${tab === t.id ? 'border-[#1a56db] text-[#1a56db]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}
            >
              {t.label}
              {t.id === 'sections' && <span className="ml-1.5 text-[10px] bg-slate-100 text-slate-600 rounded px-1.5 py-0.5">{filledCount}/{EDITABLE_SECTION_TABS.length}</span>}
              {t.id === 'updates' && form.latestUpdates.length > 0 && <span className="ml-1.5 text-[10px] bg-slate-100 text-slate-600 rounded px-1.5 py-0.5">{form.latestUpdates.length}</span>}
              {t.id === 'gallery' && form.galleryImages.length > 0 && <span className="ml-1.5 text-[10px] bg-slate-100 text-slate-600 rounded px-1.5 py-0.5">{form.galleryImages.length}</span>}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <p className="text-sm text-slate-400">Loading college…</p>
          ) : (
            <>
              {tab === 'basic' && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <Field label="College name *" className="sm:col-span-2"><input required value={form.name} onChange={set('name')} className={inputCls} placeholder="IIT Delhi - Indian Institute of Technology [IITD]" /></Field>
                  <Field label="Short name" hint="Used in headings, e.g. “IITD Admission 2027”"><input value={form.shortName} onChange={set('shortName')} className={inputCls} placeholder="IITD" /></Field>
                  <Field label="URL slug" hint={`Page URL: /colleges/${form.slug || 'auto-from-name'}`}><input value={form.slug} onChange={set('slug')} className={inputCls} placeholder="iit-delhi (leave blank to auto-generate)" /></Field>
                  <Field label="City *"><input required value={form.city} onChange={set('city')} className={inputCls} /></Field>
                  <Field label="State / Region *"><input required value={form.state} onChange={set('state')} className={inputCls} placeholder="Delhi NCR" /></Field>
                  <Field label="Full address" className="sm:col-span-2"><input value={form.address} onChange={set('address')} className={inputCls} /></Field>
                  <Field label="Type">
                    <select value={form.universityType} onChange={set('universityType')} className={inputCls}>
                      {['Private', 'Government', 'Autonomous', 'Deemed', 'Central', 'State'].map((t) => <option key={t}>{t}</option>)}
                    </select>
                  </Field>
                  <Field label="Established year"><input type="number" value={form.establishedYear} onChange={set('establishedYear')} className={inputCls} /></Field>
                  <Field label="Website"><input value={form.website} onChange={set('website')} className={inputCls} placeholder="https://" /></Field>
                  <Field label="Email"><input type="email" value={form.email} onChange={set('email')} className={inputCls} /></Field>
                  <Field label="Phone"><input value={form.phone} onChange={set('phone')} className={inputCls} /></Field>
                  <Field label="Status">
                    <select value={form.status} onChange={set('status')} className={inputCls}>
                      <option value="active">Active (visible)</option>
                      <option value="inactive">Inactive (hidden)</option>
                    </select>
                  </Field>
                  <Field label="Logo image URL"><input value={form.logoUrl} onChange={set('logoUrl')} className={inputCls} placeholder="https://… (square image)" /></Field>
                  <Field label="Banner image URL"><input value={form.bannerUrl} onChange={set('bannerUrl')} className={inputCls} placeholder="https://… (campus photo)" /></Field>
                  {(form.logoUrl || form.bannerUrl) && (
                    <div className="sm:col-span-2 flex gap-3 items-center">
                      {form.logoUrl && <img src={form.logoUrl} alt="Logo preview" className="w-14 h-14 rounded-full object-contain border border-slate-200" />}
                      {form.bannerUrl && <img src={form.bannerUrl} alt="Banner preview" className="h-14 w-40 rounded object-cover border border-slate-200" />}
                    </div>
                  )}
                  <Field label="Overview (shown at top of Info tab)" className="sm:col-span-2"><textarea rows={4} value={form.overview} onChange={set('overview')} className={inputCls} /></Field>
                </div>
              )}

              {tab === 'card' && (
                <div className="grid sm:grid-cols-2 gap-4">
                  <label className="sm:col-span-2 flex items-center gap-2 text-sm font-semibold text-slate-800 bg-blue-50 border border-blue-100 rounded-lg p-3">
                    <input type="checkbox" checked={Boolean(form.isFeatured)} onChange={set('isFeatured')} className="w-4 h-4" />
                    Show on Home page in “Top Universities/Colleges”
                  </label>
                  <Field label="Home page position" hint="1 = first. Leave blank to sort by rating."><input type="number" min="0" value={form.displayOrder ?? ''} onChange={set('displayOrder')} className={inputCls} /></Field>
                  <Field label="Approvals" hint="Shown under name on card, e.g. AICTE, UGC"><input value={form.approvalsText} onChange={set('approvalsText')} className={inputCls} /></Field>
                  <Field label="Top course name"><input value={form.topCourseName} onChange={set('topCourseName')} className={inputCls} placeholder="B.Tech Computer Science and Engineering" /></Field>
                  <Field label="Top course total fee (₹)" hint={form.topCourseFee ? `Shows as: ${formatFeeShort(form.topCourseFee)} Total Fees` : 'Enter full amount, e.g. 1174000'}><input type="number" value={form.topCourseFee ?? ''} onChange={set('topCourseFee')} className={inputCls} /></Field>
                  <Field label="Shikhar360 score (out of 10)"><input type="number" step="0.1" min="0" max="10" value={form.score ?? ''} onChange={set('score')} className={inputCls} /></Field>
                  <Field label="Rating (out of 5)"><input type="number" step="0.1" min="0" max="5" value={form.rating ?? ''} onChange={set('rating')} className={inputCls} /></Field>
                  <Field label="Number of reviews"><input type="number" min="0" value={form.reviewCount ?? ''} onChange={set('reviewCount')} className={inputCls} /></Field>
                  <Field label="NIRF rank"><input type="number" min="0" value={form.nirfRanking ?? ''} onChange={set('nirfRanking')} className={inputCls} /></Field>
                  <Field label="Ranking line on card" className="sm:col-span-2"><input value={form.rankingText} onChange={set('rankingText')} className={inputCls} placeholder="#2 NIRF Engineering, #4 NIRF Overall" /></Field>
                  <Field label="Average package"><input value={form.averagePackage} onChange={set('averagePackage')} className={inputCls} placeholder="₹20.5 LPA" /></Field>
                  <Field label="Highest package"><input value={form.highestPackage} onChange={set('highestPackage')} className={inputCls} placeholder="₹2.1 CPA" /></Field>
                  <Field label="Brochure PDF URL" className="sm:col-span-2" hint="If empty, “Download Brochure” opens the enquiry form (lead capture)."><input value={form.brochureUrl} onChange={set('brochureUrl')} className={inputCls} placeholder="https://…/brochure.pdf" /></Field>
                </div>
              )}

              {tab === 'updates' && (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <p className="text-xs text-slate-500">Shown in “Latest Updates and News” on the Info tab (top 3) and fully on News tab.</p>
                    <button type="button" onClick={addUpdate} className="flex items-center gap-1 px-3 py-1.5 bg-[#1a56db] text-white rounded-lg text-xs font-bold"><Plus className="w-3.5 h-3.5" />Add update</button>
                  </div>
                  {form.latestUpdates.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">No updates yet.</p>}
                  {form.latestUpdates.map((u, i) => (
                    <div key={i} className="grid grid-cols-12 gap-2 items-start p-3 border border-slate-200 rounded-lg">
                      <input type="date" value={u.date || ''} onChange={(e) => setUpdate(i, 'date', e.target.value)} className={`${inputCls} col-span-12 sm:col-span-3`} />
                      <textarea rows={2} value={u.text || ''} onChange={(e) => setUpdate(i, 'text', e.target.value)} placeholder="GATE 2027 will be held between Feb 6 & 21, 2027…" className={`${inputCls} col-span-12 sm:col-span-9`} />
                      <input value={u.link || ''} onChange={(e) => setUpdate(i, 'link', e.target.value)} placeholder="Read more link (optional) https://…" className={`${inputCls} col-span-12 sm:col-span-9`} />
                      <div className="col-span-12 sm:col-span-3 flex justify-end gap-1">
                        <button type="button" onClick={() => moveUpdate(i, -1)} className="p-2 rounded hover:bg-slate-100 text-slate-500" aria-label="Move up"><ArrowUp className="w-4 h-4" /></button>
                        <button type="button" onClick={() => moveUpdate(i, 1)} className="p-2 rounded hover:bg-slate-100 text-slate-500" aria-label="Move down"><ArrowDown className="w-4 h-4" /></button>
                        <button type="button" onClick={() => removeUpdate(i)} className="p-2 rounded hover:bg-rose-50 text-rose-600" aria-label="Delete"><Trash2 className="w-4 h-4" /></button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {tab === 'sections' && (
                <div className="grid md:grid-cols-[200px_1fr] gap-4 h-full">
                  <div className="flex md:flex-col gap-1 overflow-x-auto md:overflow-visible">
                    {EDITABLE_SECTION_TABS.map((t) => {
                      const filled = (form.sections[t.id] || '').trim();
                      return (
                        <button
                          key={t.id}
                          type="button"
                          onClick={() => setSectionKey(t.id)}
                          className={`text-left px-3 py-2 rounded-lg text-xs font-semibold whitespace-nowrap flex items-center justify-between gap-2 ${sectionKey === t.id ? 'bg-[#1a56db] text-white' : 'text-slate-700 hover:bg-slate-100'}`}
                        >
                          {t.label}
                          <span className={`w-2 h-2 rounded-full ${filled ? 'bg-emerald-400' : 'bg-slate-300'}`} />
                        </button>
                      );
                    })}
                    <p className="hidden md:block text-[11px] text-slate-400 mt-3 px-1">Reviews, Gallery and College Compare tabs are built automatically.</p>
                  </div>

                  <div className="flex flex-col min-h-[420px]">
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-sm font-bold text-slate-900">{EDITABLE_SECTION_TABS.find((t) => t.id === sectionKey)?.label} tab</span>
                      <button type="button" onClick={() => setPreview((p) => !p)} className="flex items-center gap-1 text-xs font-semibold text-[#1a56db]">
                        {preview ? <><PencilLine className="w-3.5 h-3.5" />Edit</> : <><Eye className="w-3.5 h-3.5" />Preview</>}
                      </button>
                    </div>
                    {preview ? (
                      <div className="flex-1 border border-slate-200 rounded-lg p-4 overflow-y-auto">
                        {sectionText.trim() ? <RichText text={sectionText} /> : <p className="text-sm text-slate-400">Nothing written yet.</p>}
                      </div>
                    ) : (
                      <textarea
                        value={sectionText}
                        onChange={(e) => setForm((f) => ({ ...f, sections: { ...f.sections, [sectionKey]: e.target.value } }))}
                        placeholder={FORMAT_HELP}
                        className={`${inputCls} flex-1 font-mono text-[13px] leading-relaxed min-h-[360px]`}
                      />
                    )}
                    <details className="mt-2 text-[11px] text-slate-500">
                      <summary className="cursor-pointer font-semibold">Formatting help</summary>
                      <pre className="mt-1 p-2 bg-slate-50 rounded border border-slate-200 whitespace-pre-wrap">{FORMAT_HELP}</pre>
                    </details>
                  </div>
                </div>
              )}

              {tab === 'gallery' && (
                <div className="space-y-4">
                  <div className="flex gap-2">
                    <input value={newImage} onChange={(e) => setNewImage(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addImage(); } }} placeholder="Paste image URL https://…" className={inputCls} />
                    <button type="button" onClick={addImage} className="flex items-center gap-1 px-4 bg-[#1a56db] text-white rounded-lg text-xs font-bold whitespace-nowrap"><Plus className="w-3.5 h-3.5" />Add</button>
                  </div>
                  {form.galleryImages.length === 0 && <p className="text-sm text-slate-400 py-6 text-center">No gallery images yet.</p>}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    {form.galleryImages.map((src, i) => (
                      <div key={i} className="relative group aspect-[4/3] rounded-lg overflow-hidden bg-slate-100 border border-slate-200">
                        <img src={src} alt="" className="w-full h-full object-cover" />
                        <button type="button" onClick={() => removeImage(i)} className="absolute top-1.5 right-1.5 p-1.5 rounded-full bg-white/90 text-rose-600 opacity-0 group-hover:opacity-100" aria-label="Remove image"><Trash2 className="w-3.5 h-3.5" /></button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 px-6 py-3 border-t border-slate-100 bg-slate-50">
          <p className="text-xs text-rose-600 font-semibold min-h-[1em]">{error}</p>
          <div className="flex gap-2">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg text-sm font-semibold text-slate-600 hover:bg-slate-200">Cancel</button>
            <button type="submit" disabled={saving || loading} className="px-5 py-2 bg-[#1a56db] hover:bg-[#1e429f] disabled:opacity-60 text-white font-bold rounded-lg text-sm">
              {saving ? 'Saving…' : isEdit ? 'Save Changes' : 'Create College'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
