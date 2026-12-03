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
  Typography,
} from '@mui/material'
import { allApplicationAccessKeys, applicationAccessOptions } from '../../constants/applicationPermissions'
import type { LocalUser } from '../../types/auth'

export type UserPermissionUpdate = {
  hasUraPermission: boolean
  isAdministrator: boolean
  isActive: boolean
  applicationPermissions: string[]
}

type EditUserPermissionsDialogProps = {
  user: LocalUser
  currentUserId: string
  onClose: () => void
  onSave: (userId: string, permissions: UserPermissionUpdate) => Promise<void>
}

export default function EditUserPermissionsDialog({
  user,
  currentUserId,
  onClose,
  onSave,
}: EditUserPermissionsDialogProps) {
  const [hasUraPermission, setHasUraPermission] = useState(user.hasUraPermission)
  const [isAdministrator, setIsAdministrator] = useState(user.isAdministrator)
  const [isActive, setIsActive] = useState(user.isActive)
  const [applicationPermissions, setApplicationPermissions] = useState(user.applicationPermissions)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setError('')
    setSaving(true)

    try {
      await onSave(user.id, {
        hasUraPermission: hasUraPermission || isAdministrator,
        isAdministrator,
        isActive,
        applicationPermissions: isAdministrator ? allApplicationAccessKeys : applicationPermissions,
      })
      onClose()
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Ovlasti nije moguće spremiti.')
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
    <Dialog open onClose={onClose} fullWidth maxWidth="sm">
      <DialogTitle>Prava korisnika: {user.displayName}</DialogTitle>
      <Box component="form" onSubmit={submit}>
        <DialogContent dividers>
          <Stack spacing={1}>
            <Typography variant="body2" color="text.secondary">{user.userName}</Typography>
            <Typography variant="subtitle2" sx={{ mt: 1 }}>DMS</Typography>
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
            <Typography variant="subtitle2" sx={{ mt: 1 }}>Pristup aplikacijama</Typography>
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
            <FormControlLabel
              control={
                <Checkbox
                  checked={isAdministrator}
                  disabled={user.id === currentUserId}
                  onChange={(event) => setIsAdministrator(event.target.checked)}
                />
              }
              label="Administrator — upravljanje korisnicima i pristup svim aplikacijama"
            />
            <FormControlLabel
              control={
                <Checkbox
                  checked={isActive}
                  disabled={user.id === currentUserId}
                  onChange={(event) => setIsActive(event.target.checked)}
                />
              }
              label="Korisnički račun aktivan"
            />
            {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} disabled={saving}>Odustani</Button>
          <Button type="submit" variant="contained" disabled={saving}>
            {saving ? 'Spremam…' : 'Spremi prava'}
          </Button>
        </DialogActions>
      </Box>
    </Dialog>
  )
}
