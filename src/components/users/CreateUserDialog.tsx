import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Checkbox,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Stack,
  TextField,
  Typography,
} from '@mui/material'
import { allApplicationAccessKeys, applicationAccessOptions } from '../../constants/applicationPermissions'

export type NewLocalUser = {
  userName: string
  displayName: string
  password: string
  hasUraPermission: boolean
  isAdministrator: boolean
  applicationPermissions: string[]
}

type CreateUserDialogProps = {
  open: boolean
  onClose: () => void
  onCreate: (user: NewLocalUser) => Promise<void>
}

export default function CreateUserDialog({
  open,
  onClose,
  onCreate,
}: CreateUserDialogProps) {
  const [userName, setUserName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [password, setPassword] = useState('')
  const [hasUraPermission, setHasUraPermission] = useState(false)
  const [isAdministrator, setIsAdministrator] = useState(false)
  const [applicationPermissions, setApplicationPermissions] = useState<string[]>([])
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaving(true)

    try {
      await onCreate({
        userName,
        displayName,
        password,
        hasUraPermission: hasUraPermission || isAdministrator,
        isAdministrator,
        applicationPermissions: isAdministrator ? allApplicationAccessKeys : applicationPermissions,
      })
      setUserName('')
      setDisplayName('')
      setPassword('')
      setHasUraPermission(false)
      setIsAdministrator(false)
      setApplicationPermissions([])
      onClose()
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Korisnika nije moguće stvoriti.')
    } finally {
      setSaving(false)
    }
  }

  const toggleApplication = (key: string, checked: boolean) => {
    setApplicationPermissions((current) =>
      checked ? [...current, key] : current.filter((item) => item !== key),
    )
    if (key === 'dms' && !checked) setHasUraPermission(false)
  }

  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Dodaj korisnika</DialogTitle>
      <Box component="form" onSubmit={submit}>
        <DialogContent dividers>
          <Stack spacing={2}>
            <TextField
              label="Korisničko ime"
              value={userName}
              onChange={(event) => setUserName(event.target.value)}
              autoComplete="off"
              required
              fullWidth
            />
            <TextField
              label="Ime i prezime"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              required
              fullWidth
            />
            <TextField
              label="Privremena lozinka (najmanje 12 znakova)"
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              autoComplete="new-password"
              slotProps={{ htmlInput: { minLength: 12, maxLength: 200 } }}
              required
              fullWidth
            />
            <Box>
              <Typography variant="subtitle2">DMS</Typography>
              <Typography variant="body2" color="text.secondary">
                DMS pristup dodjeljuje se odabirom aplikacije; unos i izmjene računa traže dodatnu ovlast.
              </Typography>
              <FormControlLabel
                control={
                  <Checkbox
                    checked={hasUraPermission || isAdministrator}
                    disabled={isAdministrator}
                    onChange={(event) => {
                      setHasUraPermission(event.target.checked)
                      if (event.target.checked) {
                        setApplicationPermissions((current) =>
                          current.includes('dms') ? current : [...current, 'dms'],
                        )
                      }
                    }}
                  />
                }
                label="Može unositi i mijenjati ulazne račune"
              />
            </Box>
            <Box>
              <Typography variant="subtitle2" sx={{ mb: 0.5 }}>Pristup aplikacijama</Typography>
              <Stack>
                {applicationAccessOptions.map((option) => (
                  <FormControlLabel
                    key={option.key}
                    control={
                      <Checkbox
                        checked={isAdministrator || applicationPermissions.includes(option.key)}
                        disabled={isAdministrator}
                        onChange={(event) => toggleApplication(option.key, event.target.checked)}
                      />
                    }
                    label={option.title}
                  />
                ))}
              </Stack>
            </Box>
            <FormControlLabel
              control={
                <Checkbox
                  checked={isAdministrator}
                  onChange={(event) => setIsAdministrator(event.target.checked)}
                />
              }
              label="Administrator — upravljanje korisnicima i pristup svim aplikacijama"
            />
            {error && <Alert severity="error">{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Odustani</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Stvaram korisnika…' : 'Stvori korisnika'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
