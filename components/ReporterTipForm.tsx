'use client';

import React, { useState } from 'react';
import { Camera, CheckCircle2, Send, ShieldCheck } from 'lucide-react';

const DOLJ_LOCALITIES = [
  'Craiova',
  'Calafat',
  'Băilești',
  'Filiași',
  'Segarcea',
  'Bechet',
  'Dăbuleni',
  'Teasc',
  'Podari',
  'Malu Mare',
  'Cârcea',
  'Pielești',
  'Ișalnița',
  'Șimnicu de Sus',
  'Mischii',
  'Altă localitate din Dolj',
];

export function ReporterTipForm() {
  const [title, setTitle] = useState('');
  const [locality, setLocality] = useState('Craiova');
  const [details, setDetails] = useState('');
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [website, setWebsite] = useState('');
  const [photo, setPhoto] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0] || null;
    setPhoto(f);
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(f ? URL.createObjectURL(f) : null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const fd = new FormData();
      fd.append('title', title);
      fd.append('locality', locality);
      fd.append('details', details);
      fd.append('name', name);
      fd.append('contact', contact);
      fd.append('website', website);
      if (photo) fd.append('photo', photo);

      const res = await fetch('/api/tips', { method: 'POST', body: fd });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || 'Nu s-a putut trimite informația.');
        return;
      }
      setSent(true);
      setTitle('');
      setDetails('');
      setPhoto(null);
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
    } catch {
      setError('Eroare de conexiune. Încearcă din nou.');
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="border border-[var(--accent)] bg-[var(--bg-surface)] p-6 space-y-3">
        <div className="flex items-center gap-2 text-[var(--accent)] font-bold text-lg">
          <CheckCircle2 className="w-5 h-5" /> Știrea a fost trimisă redacției Dolj24!
        </div>
        <p className="text-sm text-[var(--text-secondary)]">
          Mulțumim! Echipa noastră verifică informațiile și fotografiile trimise și le va publica cât mai rapid.
        </p>
        <button
          type="button"
          onClick={() => setSent(false)}
          className="px-4 py-2 text-xs font-bold bg-[var(--accent)] text-[var(--accent-contrast)] cursor-pointer"
        >
          Trimite altă știre
        </button>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="border border-[var(--border-hairline)] bg-[var(--bg-surface)] p-5 sm:p-7 space-y-5">
      {/* Honeypot */}
      <input
        type="text"
        name="website"
        value={website}
        onChange={(e) => setWebsite(e.target.value)}
        tabIndex={-1}
        autoComplete="off"
        className="hidden"
        aria-hidden="true"
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="sm:col-span-2">
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
            Ce s-a întâmplat? (Titlu scurt) *
          </label>
          <input
            type="text"
            required
            minLength={4}
            maxLength={140}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ex: Accident pe Calea București / Avarie la apă în cartierul..."
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>

        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
            Localitate *
          </label>
          <select
            value={locality}
            onChange={(e) => setLocality(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          >
            {DOLJ_LOCALITIES.map((loc) => (
              <option key={loc} value={loc}>
                {loc}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
          Detalii (locație exactă, oră, ce ai observat) *
        </label>
        <textarea
          required
          minLength={10}
          maxLength={2600}
          rows={5}
          value={details}
          onChange={(e) => setDetails(e.target.value)}
          placeholder="Descrie pe scurt ce s-a întâmplat, strada/zona și ora aproximativă..."
          className="w-full px-3.5 py-2.5 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
        />
      </div>

      <div>
        <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1.5">
          Atașează o fotografie de la fața locului (opțional, max 8 MB)
        </label>
        <label className="flex items-center gap-3 px-4 py-3 border border-dashed border-[var(--border-hairline)] bg-[var(--bg-canvas)] hover:border-[var(--accent)] cursor-pointer transition-colors">
          <Camera className="w-5 h-5 text-[var(--accent)] shrink-0" />
          <span className="text-sm text-[var(--text-secondary)] truncate">
            {photo ? photo.name : 'Alege poză din telefon sau fă o fotografie acum'}
          </span>
          <input
            type="file"
            accept="image/*"
            onChange={handlePhotoChange}
            className="hidden"
          />
        </label>
        {previewUrl && (
          <div className="mt-3">
            <img
              src={previewUrl}
              alt="Previzualizare fotografie"
              className="max-h-56 border border-[var(--border-hairline)] object-cover"
            />
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-[var(--border-hairline)]">
        <div>
          <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
            Numele tău (opțional — poți rămâne anonim)
          </label>
          <input
            type="text"
            maxLength={100}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Opțional"
            className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-[var(--text-muted)] mb-1.5">
            Telefon / Email (opțional, dacă vrei să te contactăm)
          </label>
          <input
            type="text"
            maxLength={120}
            value={contact}
            onChange={(e) => setContact(e.target.value)}
            placeholder="Opțional"
            className="w-full px-3.5 py-2 text-sm bg-[var(--bg-canvas)] border border-[var(--border-hairline)] text-[var(--text-primary)] focus:outline-none focus:border-[var(--accent)]"
          />
        </div>
      </div>

      {error && (
        <p className="text-sm text-red-500 font-medium">{error}</p>
      )}

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
        <p className="text-xs text-[var(--text-muted)] inline-flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-[var(--accent)] shrink-0" />
          Identitatea surselor este protejată confidențial.
        </p>
        <button
          type="submit"
          disabled={loading}
          className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-bold bg-[var(--accent)] text-[var(--accent-contrast)] hover:opacity-90 transition-opacity cursor-pointer disabled:opacity-60"
        >
          <Send className="w-4 h-4" /> {loading ? 'Se trimite...' : 'Trimite redacției Dolj24'}
        </button>
      </div>
    </form>
  );
}
