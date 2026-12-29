import { NumberField } from '@/components/NumberField';
import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import type { TeamMember, TeamMemberInput } from '@autoroom/api/client';
import {
  Alert,
  Avatar,
  Button,
  Dialog,
  Divider,
  DialogActions,
  DialogContent,
  DialogTitle,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import { useAuth } from '@/auth/AuthProvider';
import { errorMessage, extractFieldErrors } from '@/lib/api';
import { UploadField } from '@/components/UploadField';
import { assetUrl } from '@/lib/assets';

/** Add or edit a person in the About page's "Մեր թիմը" grid. */
export function TeamMemberDialog({
  member,
  nextPosition,
  onClose,
  onDone,
}: {
  member?: TeamMember;
  nextPosition: number;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { api } = useAuth();

  const [draft, setDraft] = useState<TeamMemberInput>(() =>
    member
      ? {
          name: member.name,
          title: member.title,
          photoUrl: member.photoUrl,
          photoThumbnailUrl: member.photoThumbnailUrl,
          linkedinUrl: member.linkedinUrl,
          translations: member.translations,
          position: member.position,
        }
      : {
          name: '',
          title: '',
          photoUrl: null,
          photoThumbnailUrl: null,
          linkedinUrl: null,
          translations: null,
          position: nextPosition,
        },
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const mutation = useMutation({
    mutationFn: () => (member ? api.team.update(member.id, draft) : api.team.create(draft)),
    onSuccess: () => onDone(member ? 'Team member saved.' : 'Team member added.'),
    onError: (caught) => {
      setFieldErrors(extractFieldErrors(caught));
      setError(errorMessage(caught));
    },
  });

  /** One language's wording of one field; blank means "show the Armenian". */
  function setTranslation(lang: 'ru' | 'en', key: 'name' | 'title', value: string) {
    setDraft((current) => ({
      ...current,
      translations: {
        ...(current.translations ?? {}),
        [lang]: { ...(current.translations?.[lang] ?? {}), [key]: value },
      },
    }));
  }

  function set<K extends keyof TeamMemberInput>(key: K, value: TeamMemberInput[K]) {
    setDraft((current) => ({ ...current, [key]: value }));
  }

  const incomplete = !draft.name.trim() || !draft.title.trim();

  return (
    <Dialog open onClose={mutation.isPending ? undefined : onClose} maxWidth="sm" fullWidth>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          setError(null);
          setFieldErrors({});
          mutation.mutate();
        }}
      >
        <DialogTitle>{member ? 'Edit team member' : 'Add team member'}</DialogTitle>
        <DialogContent>
          <Stack spacing={2.5} sx={{ pt: 1 }}>
            {error && <Alert severity="error">{error}</Alert>}

            <TextField
              label="Name"
              value={draft.name}
              onChange={(event) => set('name', event.target.value)}
              required
              fullWidth
              error={Boolean(fieldErrors.name)}
              helperText={fieldErrors.name ?? 'e.g. Դավիթ Պետրոսյան'}
            />

            <TextField
              label="Title"
              value={draft.title}
              onChange={(event) => set('title', event.target.value)}
              required
              fullWidth
              error={Boolean(fieldErrors.title)}
              helperText={fieldErrors.title ?? 'e.g. CEO'}
            />

            <Divider textAlign="left">
              <Typography variant="caption" color="text.secondary">
                Other languages (optional)
              </Typography>
            </Divider>
            <Typography variant="body2" color="text.secondary">
              What English and Russian visitors see. Blank fields show the Armenian above.
            </Typography>
            {(['en', 'ru'] as const).map((lang) => (
              <Stack key={lang} direction={{ xs: 'column', sm: 'row' }} spacing={2}>
                <TextField
                  label={`Name (${lang})`}
                  value={draft.translations?.[lang]?.name ?? ''}
                  onChange={(event) => setTranslation(lang, 'name', event.target.value)}
                  fullWidth
                />
                <TextField
                  label={`Title (${lang})`}
                  value={draft.translations?.[lang]?.title ?? ''}
                  onChange={(event) => setTranslation(lang, 'title', event.target.value)}
                  fullWidth
                />
              </Stack>
            ))}

            <UploadField
              label="Photo"
              accept="image/*"
              value={draft.photoUrl ?? null}
              onChange={(url) => set('photoUrl', url)}
              withThumbnail
              onThumbnailChange={(url) => set('photoThumbnailUrl', url)}
              helperText={
                fieldErrors.photoUrl ??
                'Shown as the full card background — a portrait crop looks best.'
              }
              disabled={mutation.isPending}
              preview={(url) => (
                <Avatar
                  src={assetUrl(url)}
                  imgProps={{ referrerPolicy: 'no-referrer' }}
                  alt=""
                  variant="rounded"
                  sx={{ width: 96, height: 96 }}
                />
              )}
            />

            <TextField
              label="LinkedIn URL"
              value={draft.linkedinUrl ?? ''}
              onChange={(event) => set('linkedinUrl', event.target.value || null)}
              fullWidth
              error={Boolean(fieldErrors.linkedinUrl)}
              helperText={
                fieldErrors.linkedinUrl ??
                'Optional — the card only shows the LinkedIn icon when this is set.'
              }
            />

            <NumberField
              label="Position"
              value={draft.position}
              onValueChange={(raw) => set('position', Math.max(0, Number(raw) || 0))}
              sx={{ width: 140 }}
              slotProps={{ htmlInput: { min: 0, max: 999 } }}
              error={Boolean(fieldErrors.position)}
              helperText={fieldErrors.position ?? 'Lower shows first.'}
            />
          </Stack>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={onClose} disabled={mutation.isPending} color="inherit">
            Cancel
          </Button>
          <Button type="submit" variant="contained" disabled={incomplete || mutation.isPending}>
            {mutation.isPending ? 'Saving…' : 'Save'}
          </Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
