import { useCallback, useEffect, useRef, useState } from 'react'
import type { FormEvent } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Divider,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  MenuItem,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material'
import {
  BusinessOutlined,
  DeleteOutlined,
  EditOutlined,
  SaveOutlined,
} from '@mui/icons-material'
import { apiFetch } from '../api/apiClient'
import '../styles/partners.css'

type PartnerDraft = {
  name: string
  partnerType: string
  taxNumber: string
  address: string
  postalCode: string
  city: string
  country: string
  email: string
  phone: string
  iban: string
  notes: string
}

type ApiProblem = {
  message?: string
  title?: string
  errors?: Record<string, string[]>
}

type PartnerRecord = {
  id: string
  name: string
  partnerType: string
  taxNumber: string | null
  address: string | null
  postalCode: string | null
  city: string | null
  country: string
  email: string | null
  phone: string | null
  iban: string | null
  notes: string | null
  isActive: boolean
}

const emptyPartner = (): PartnerDraft => ({
  name: '',
  partnerType: '',
  taxNumber: '',
  address: '',
  postalCode: '',
  city: '',
  country: 'Hrvatska',
  email: '',
  phone: '',
  iban: '',
  notes: '',
})

async function getApiError(response: Response, fallback: string) {
  try {
    const problem = await response.json() as ApiProblem
    const validationMessage = Object.values(problem.errors ?? {})[0]?.[0]
    return problem.message || validationMessage || problem.title || fallback
  } catch {
    return fallback
  }
}

export default function PartnersPage() {
  const [partner, setPartner] = useState<PartnerDraft>(emptyPartner)
  const [partners, setPartners] = useState<PartnerRecord[]>([])
  const [editingPartner, setEditingPartner] = useState<PartnerRecord | null>(null)
  const [deletingPartner, setDeletingPartner] = useState<PartnerRecord | null>(null)
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const formRef = useRef<HTMLDivElement>(null)

  const loadPartners = useCallback(async () => {
    const response = await apiFetch('/api/partners')
    if (!response.ok) throw new Error(await getApiError(response, 'Popis partnera nije moguće učitati.'))
    return await response.json() as PartnerRecord[]
  }, [])

  useEffect(() => {
    let cancelled = false
    void loadPartners()
      .then((result) => {
        if (!cancelled) {
          setPartners(result)
          setError('')
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Greška pri učitavanju partnera.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [loadPartners])

  const updatePartner = (field: keyof PartnerDraft, value: string) => {
    setPartner((current) => ({ ...current, [field]: value }))
    setError('')
    setSuccess('')
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setSaving(true)
    setError('')
    setSuccess('')

    try {
      const response = await apiFetch(
        editingPartner ? `/api/partners/${editingPartner.id}` : '/api/partners',
        {
          method: editingPartner ? 'PUT' : 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(partner),
        },
      )

      if (!response.ok) {
        throw new Error(await getApiError(response, 'Partnera nije moguće spremiti.'))
      }

      const savedPartner = await response.json() as PartnerRecord
      setPartners((current) => [
        ...current.filter((item) => item.id !== savedPartner.id),
        savedPartner,
      ].sort((first, second) => first.name.localeCompare(second.name, 'hr')))
      setPartner(emptyPartner())
      setSuccess(editingPartner
        ? `Podaci partnera „${savedPartner.name}” su ažurirani.`
        : `Partner „${savedPartner.name}” uspješno je dodan.`)
      setEditingPartner(null)
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Partnera nije moguće spremiti.')
    } finally {
      setSaving(false)
    }
  }

  const startEditing = (item: PartnerRecord) => {
    setEditingPartner(item)
    setPartner({
      name: item.name,
      partnerType: item.partnerType,
      taxNumber: item.taxNumber ?? '',
      address: item.address ?? '',
      postalCode: item.postalCode ?? '',
      city: item.city ?? '',
      country: item.country,
      email: item.email ?? '',
      phone: item.phone ?? '',
      iban: item.iban ?? '',
      notes: item.notes ?? '',
    })
    setError('')
    setSuccess('')
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const resetForm = () => {
    setPartner(emptyPartner())
    setEditingPartner(null)
    setError('')
    setSuccess('')
  }

  const deletePartner = async () => {
    if (!deletingPartner) return

    setDeleting(true)
    setError('')
    try {
      const response = await apiFetch(`/api/partners/${deletingPartner.id}`, { method: 'DELETE' })
      if (!response.ok) {
        throw new Error(await getApiError(response, 'Partnera nije moguće obrisati.'))
      }

      setPartners((current) => current.filter((item) => item.id !== deletingPartner.id))
      if (editingPartner?.id === deletingPartner.id) resetForm()
      setSuccess(`Partner „${deletingPartner.name}” je obrisan.`)
      setDeletingPartner(null)
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Partnera nije moguće obrisati.')
    } finally {
      setDeleting(false)
    }
  }

  const visiblePartners = partners.filter((item) => {
    const query = search.trim().toLocaleLowerCase('hr')
    return !query || [
      item.name,
      item.partnerType,
      item.taxNumber ?? '',
      item.email ?? '',
      item.phone ?? '',
      item.city ?? '',
    ].some((value) => value.toLocaleLowerCase('hr').includes(query))
  })

  return (
    <>
      <Box className="page-heading partners-page-heading">
        <Box>
          <Typography className="eyebrow">GSV GRADIX · PARTNERI</Typography>
          <Typography component="h1">Partneri</Typography>
          <Typography className="partners-page-description">
            Pregledajte, dodajte i uređujte poslovne partnere.
          </Typography>
        </Box>
      </Box>

      {error && <Alert severity="error" className="partners-alert">{error}</Alert>}
      {success && <Alert severity="success" className="partners-alert">{success}</Alert>}

      <Box className="partners-content-layout">
        <Card className="partners-list-card" elevation={0}>
        <Box className="partners-list-heading">
          <Box>
            <Typography className="partners-list-title">Popis partnera</Typography>
            <Typography className="partners-list-description">
              {partners.length} {partners.length === 1 ? 'partner' : 'partnera'}
            </Typography>
          </Box>
          <TextField
            className="partners-search"
            label="Pretraži partnere"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            size="small"
          />
        </Box>
        {loading ? (
          <Box className="partners-loading"><CircularProgress size={26} /></Box>
        ) : (
          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>Partner</TableCell>
                  <TableCell>Vrsta</TableCell>
                  <TableCell>OIB / PDV ID</TableCell>
                  <TableCell>Kontakt</TableCell>
                  <TableCell>Grad</TableCell>
                  <TableCell align="right">Akcije</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {visiblePartners.map((item) => (
                  <TableRow key={item.id} hover>
                    <TableCell>
                      <Stack>
                        <Typography className="partners-table-name">{item.name}</Typography>
                        {!item.isActive && <Chip label="Neaktivan" size="small" />}
                      </Stack>
                    </TableCell>
                    <TableCell>{item.partnerType}</TableCell>
                    <TableCell>{item.taxNumber || '—'}</TableCell>
                    <TableCell>
                      <Stack>
                        <Typography className="partners-table-contact">{item.email || '—'}</Typography>
                        {item.phone && <Typography className="partners-table-contact">{item.phone}</Typography>}
                      </Stack>
                    </TableCell>
                    <TableCell>{item.city || '—'}</TableCell>
                    <TableCell align="right">
                      <IconButton
                        aria-label={`Uredi partnera ${item.name}`}
                        title="Uredi"
                        onClick={() => startEditing(item)}
                        size="small"
                      >
                        <EditOutlined fontSize="small" />
                      </IconButton>
                      <IconButton
                        aria-label={`Obriši partnera ${item.name}`}
                        title="Obriši"
                        onClick={() => setDeletingPartner(item)}
                        size="small"
                        color="error"
                      >
                        <DeleteOutlined fontSize="small" />
                      </IconButton>
                    </TableCell>
                  </TableRow>
                ))}
                {!visiblePartners.length && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography className="partners-empty">
                        {partners.length ? 'Nema partnera koji odgovaraju pretrazi.' : 'Još nema unesenih partnera.'}
                      </Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
        </Card>

        <Card ref={formRef} className="partners-form-card" elevation={0}>
        <Box className="partners-form-title">
          <Typography component="h2">{editingPartner ? 'Uredi partnera' : 'Dodaj partnera'}</Typography>
          <Typography>
            {editingPartner
              ? `Uređujete podatke partnera „${editingPartner.name}”.`
              : 'Unesite osnovne podatke o tvrtki ili poslovnom kontaktu.'}
          </Typography>
        </Box>
        <Box component="form" onSubmit={(event) => void submit(event)}>
          <Box className="partners-form-section">
            <Box className="partners-section-heading">
              <Box className="partners-section-icon"><BusinessOutlined /></Box>
              <Box>
                <Typography component="h2">Osnovni podaci</Typography>
                <Typography>Naziv, vrsta i porezni identifikacijski broj.</Typography>
              </Box>
            </Box>
            <Box className="partners-field-grid">
              <TextField
                label="Naziv partnera / ime i prezime"
                value={partner.name}
                onChange={(event) => updatePartner('name', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 200 } }}
                autoComplete="organization"
                required
                fullWidth
              />
              <TextField
                label="Vrsta partnera"
                select
                value={partner.partnerType}
                onChange={(event) => updatePartner('partnerType', event.target.value)}
                required
                fullWidth
              >
                <MenuItem value="" disabled>Odaberite vrstu</MenuItem>
                <MenuItem value="Kupac">Kupac</MenuItem>
                <MenuItem value="Dobavljač">Dobavljač</MenuItem>
                <MenuItem value="Kupac i dobavljač">Kupac i dobavljač</MenuItem>
              </TextField>
              <TextField
                label="OIB / PDV ID"
                value={partner.taxNumber}
                onChange={(event) => updatePartner('taxNumber', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 32 } }}
                fullWidth
              />
            </Box>
          </Box>

          <Divider />

          <Box className="partners-form-section">
            <Box className="partners-section-heading">
              <Box className="partners-section-icon contact"><BusinessOutlined /></Box>
              <Box>
                <Typography component="h2">Kontakt i adresa</Typography>
                <Typography>Kontaktni podaci i sjedište partnera.</Typography>
              </Box>
            </Box>
            <Box className="partners-field-grid">
              <TextField
                label="E-pošta"
                type="email"
                value={partner.email}
                onChange={(event) => updatePartner('email', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 254 } }}
                autoComplete="email"
                fullWidth
              />
              <TextField
                label="Telefon"
                type="tel"
                value={partner.phone}
                onChange={(event) => updatePartner('phone', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 50 } }}
                autoComplete="tel"
                fullWidth
              />
              <TextField
                label="Adresa"
                value={partner.address}
                onChange={(event) => updatePartner('address', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 200 } }}
                autoComplete="street-address"
                fullWidth
              />
              <TextField
                label="Poštanski broj"
                value={partner.postalCode}
                onChange={(event) => updatePartner('postalCode', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 20 } }}
                autoComplete="postal-code"
                fullWidth
              />
              <TextField
                label="Grad"
                value={partner.city}
                onChange={(event) => updatePartner('city', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 100 } }}
                autoComplete="address-level2"
                fullWidth
              />
              <TextField
                label="Država"
                value={partner.country}
                onChange={(event) => updatePartner('country', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 100 } }}
                autoComplete="country-name"
                fullWidth
              />
              <TextField
                label="IBAN"
                value={partner.iban}
                onChange={(event) => updatePartner('iban', event.target.value)}
                slotProps={{ htmlInput: { maxLength: 34 } }}
                autoComplete="off"
                fullWidth
              />
            </Box>
          </Box>

          <Divider />

          <Box className="partners-form-section">
            <TextField
              label="Napomena"
              value={partner.notes}
              onChange={(event) => updatePartner('notes', event.target.value)}
              slotProps={{ htmlInput: { maxLength: 2000 } }}
              multiline
              minRows={3}
              fullWidth
            />
          </Box>

          <Box className="partners-form-actions">
            <Button
              className="secondary-action"
              type="button"
              onClick={resetForm}
              disabled={saving}
            >
              {editingPartner ? 'Odustani' : 'Očisti obrazac'}
            </Button>
            <Button
              className="primary-action"
              type="submit"
              startIcon={<SaveOutlined />}
              disabled={saving}
            >
              {saving ? 'Spremam…' : editingPartner ? 'Spremi izmjene' : 'Spremi partnera'}
            </Button>
          </Box>
        </Box>
        </Card>
      </Box>

      <Dialog
        open={Boolean(deletingPartner)}
        onClose={() => {
          if (!deleting) setDeletingPartner(null)
        }}
      >
        <DialogTitle>Obrisati partnera?</DialogTitle>
        <DialogContent>
          <Typography>
            Partner „{deletingPartner?.name}” bit će trajno obrisan. Ovu radnju nije moguće poništiti.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeletingPartner(null)} disabled={deleting}>Odustani</Button>
          <Button onClick={() => void deletePartner()} color="error" disabled={deleting}>
            {deleting ? 'Brišem…' : 'Obriši'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
