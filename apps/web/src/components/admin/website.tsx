'use client';

import { useState } from 'react';
import { SITE_CONTENT_DEFAULTS, type SiteContent } from '@edu/shared';
import { TextField, Toggle } from '@/components/dashboard/fields';
import { Loading, LoadError, PageHeader, Panel, Toast } from '@/components/dashboard/ui';
import { FormAlert, useSubmit } from '@/components/forms';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { useApi } from '@/lib/use-api';

type TextKey = Exclude<keyof SiteContent, 'stripOn'>;

/** The public website's words and contacts, changed here without a new release (owner, 2026-12-19). */
export function AdminWebsite() {
  const { data, error, loading, reload } = useApi<SiteContent>('/admin/site-content');
  if (loading && !data) return <Loading />;
  if (error || !data) return <LoadError error={error} retry={() => void reload()} />;
  return (
    <>
      <PageHeader
        title="Website"
        intro="Change the contacts and the words on the home page. They show on the site as soon as you save."
      />
      <WebsiteForm initial={data} />
    </>
  );
}

function WebsiteForm({ initial }: { initial: SiteContent }) {
  const [f, setF] = useState(initial);
  const [done, setDone] = useState<string | null>(null);
  const { pending, error, fieldErrors, run } = useSubmit();

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setDone(null);
    const saved = await run(() => api<SiteContent>('/admin/site-content', { method: 'PUT', json: f }));
    if (!saved) return;
    setF(saved);
    setDone('Saved. The website is updated.');
  };

  /** What every text box needs for one value. */
  const bind = (key: TextKey) => ({
    value: f[key],
    onChange: (v: string) => setF((old) => ({ ...old, [key]: v })),
    error: fieldErrors[key],
  });

  return (
    <form onSubmit={save} className="space-y-5" noValidate>
      <Panel title="Contacts" subtitle="Shown in the footer of every page. Leave a box empty to hide it.">
        <div className="grid gap-4 md:grid-cols-2">
          {f.email === SITE_CONTENT_DEFAULTS.email && (
            <div className="md:col-span-2">
              <FormAlert tone="info">
                This email address is only an example. Put your real one, so that people can reach you.
              </FormAlert>
            </div>
          )}
          <TextField
            label="Email"
            type="email"
            required
            {...bind('email')}
            hint="Also used for every “Contact us” link and on the Terms, Privacy and Refunds pages."
          />
          <TextField label="Phone" type="tel" placeholder="0772 123456" {...bind('phone')} />
          <TextField label="WhatsApp" type="tel" placeholder="0772 123456" {...bind('whatsapp')} />
          <TextField label="Address" placeholder="Building, street, town" {...bind('address')} />
          <TextField
            label="Facebook link"
            type="url"
            placeholder="https://facebook.com/…"
            {...bind('facebook')}
          />
          <TextField label="X link" type="url" placeholder="https://x.com/…" {...bind('x')} />
          <TextField
            label="LinkedIn link"
            type="url"
            placeholder="https://linkedin.com/company/…"
            {...bind('linkedin')}
          />
          <TextField
            label="YouTube link"
            type="url"
            placeholder="https://youtube.com/@…"
            {...bind('youtube')}
          />
          <TextField
            className="md:col-span-2"
            label="Line under the logo in the footer"
            required
            maxLength={160}
            {...bind('footerText')}
          />
        </div>
      </Panel>

      <Panel title="Home page: top section" subtitle="The big title and the text under it.">
        <div className="grid gap-4 md:grid-cols-3">
          <TextField label="Title, first words" maxLength={40} {...bind('heroBefore')} />
          <TextField label="Title, green words" required maxLength={24} {...bind('heroHighlight')} />
          <TextField label="Title, last words" maxLength={40} {...bind('heroAfter')} />
          <p className="on-green rounded-[12px] bg-navy px-4 py-5 text-center text-[21px] leading-snug font-bold text-white md:col-span-3">
            <span className="sr-only">Preview: </span>
            {f.heroBefore} <span className="text-[#6ee7a0]">{f.heroHighlight}</span> {f.heroAfter}
          </p>
          <TextField
            className="md:col-span-3"
            label="Text under the title"
            required
            multiline
            rows={3}
            maxLength={220}
            {...bind('heroText')}
          />
          <TextField
            className="md:col-span-3"
            label="Shorter text for phones"
            required
            maxLength={120}
            {...bind('heroTextPhone')}
          />
        </div>
      </Panel>

      <Panel title="Home page: strip above the menu" subtitle="The thin green line with the fireworks.">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <Toggle
              label="Show the strip"
              checked={f.stripOn}
              onChange={(v) => setF((old) => ({ ...old, stripOn: v }))}
            />
          </div>
          <TextField label="Bold words" required maxLength={50} {...bind('stripTitle')} />
          <TextField label="Button" required maxLength={20} {...bind('stripButton')} />
          <TextField label="Text" required maxLength={90} {...bind('stripText')} />
          <TextField label="Shorter text for phones" required maxLength={40} {...bind('stripTextPhone')} />
        </div>
      </Panel>

      <FormAlert>{error}</FormAlert>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" disabled={pending}>
          {pending ? 'Saving…' : 'Save changes'}
        </Button>
        <Toast>{done}</Toast>
      </div>
    </form>
  );
}
