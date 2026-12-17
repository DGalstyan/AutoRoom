import type { SettingRecord } from '@autoroom/api/client';
import { Stack, TextField, Typography } from '@mui/material';
import { SectionCard } from '@/pages/settings/SectionCard';
import { useSettingSection } from '@/pages/settings/useSettingSection';

const LANGUAGES = [
  { code: 'hy', label: 'Armenian' },
  { code: 'en', label: 'English' },
  { code: 'ru', label: 'Russian' },
] as const;

const FIELDS = [
  { key: 'title', label: 'Title', max: 120, hint: 'Browser tab and search result heading.' },
  {
    key: 'description',
    label: 'Description',
    max: 320,
    hint: 'About 150 characters show in search.',
  },
  { key: 'keywords', label: 'Keywords', max: 400, hint: 'Separate with commas.' },
] as const;

export function SeoSettings({
  records,
  readOnly,
}: {
  records: SettingRecord[] | undefined;
  readOnly: boolean;
}) {
  const seo = useSettingSection('seo.site', records);
  if (!seo.value) return null;

  return (
    <Stack spacing={2.5} sx={{ maxWidth: 720 }}>
      <SectionCard
        title="Search and link previews"
        description="Title and description are used on the homepage and in shared links; keywords on every page. Other pages keep their own title and description. Blank keeps the built-in text."
        dirty={seo.dirty}
        saving={seo.saving}
        readOnly={readOnly}
        onSave={seo.save}
        onSaveAsync={seo.saveAsync}
        onReset={seo.reset}
      >
        <Stack spacing={2.5}>
          {LANGUAGES.map((language) => (
            <Stack key={language.code} spacing={2.5}>
              <Typography variant="subtitle2">{language.label}</Typography>
              {FIELDS.map((field) => {
                const value = seo.value![field.key][language.code] ?? '';
                const error = seo.fieldErrors[`${field.key}.${language.code}`];
                return (
                  <TextField
                    key={field.key}
                    label={`${field.label} (${language.label})`}
                    value={value}
                    onChange={(event) =>
                      seo.patch({
                        [field.key]: {
                          ...seo.value![field.key],
                          [language.code]: event.target.value || null,
                        },
                      })
                    }
                    error={Boolean(error)}
                    helperText={error ?? `${field.hint} ${value.length}/${field.max}`}
                    slotProps={{ htmlInput: { maxLength: field.max } }}
                    multiline={field.key !== 'title'}
                    minRows={field.key === 'title' ? undefined : 2}
                    disabled={readOnly}
                    fullWidth
                  />
                );
              })}
            </Stack>
          ))}
        </Stack>
      </SectionCard>
    </Stack>
  );
}
