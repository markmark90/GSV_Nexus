import { useEffect, useState } from 'react'
import {
  CloudUploadOutlined,
  DescriptionOutlined,
  InboxOutlined,
  PictureAsPdfOutlined,
} from '@mui/icons-material'
import {
  Alert,
  Box,
  Button,
  Card,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  TextField,
  Typography,
} from '@mui/material'
import { apiBaseUrl, apiFetch } from '../../api/apiClient'
import type { DmsInboxLookups, DmsIncomingInvoice } from '../../types/dms'
import '../../styles/dms.css'

export type InboxAssignment = {
  projectCode: string
  costPlaceCode: string
  partnerId: string
  assignedToUserId: string
  approvalDueDate: string
  documentType: string
  paymentReference: string
}

export type InboxAssignmentResult = {
  success: boolean
  duplicateWarning?: string
}

type DmsInboxProps = {
  invoices: DmsIncomingInvoice[]
  canManage: boolean
  error: string
  onAssign: (
    invoice: DmsIncomingInvoice,
    assignment: InboxAssignment,
    confirmDuplicate: boolean,
  ) => Promise<InboxAssignmentResult>
  onReject: (invoice: DmsIncomingInvoice) => Promise<void>
  onErrorClear: () => void
  onSessionExpired: () => void
}

type AssignmentPanelProps = {
  invoice: DmsIncomingInvoice
  position: number
  total: number
  canManage: boolean
  lookups: DmsInboxLookups | null
  lookupError: string
  error: string
  onAssign: (
    invoice: DmsIncomingInvoice,
    assignment: InboxAssignment,
    confirmDuplicate: boolean,
  ) => Promise<InboxAssignmentResult>
  onReject: (invoice: DmsIncomingInvoice) => Promise<void>
  onSkip: () => void
  onErrorClear: () => void
}

const sourceLabel = (source?: string) => {
  const normalizedSource = source?.toLocaleLowerCase('hr-HR') ?? ''
  if (normalizedSource.includes('e-račun') || normalizedSource.includes('e-racun')) return 'e-račun'
  if (normalizedSource.includes('mail')) return 'e-mail'
  if (normalizedSource.includes('skener') || normalizedSource.includes('sken')) return 'skener'
  if (normalizedSource.includes('datoteka') || normalizedSource.includes('upload')) return 'upload'
  return source || 'ručni unos'
}

const sourceIcon = (source: string) => {
  if (source === 'e-račun') return <DescriptionOutlined />
  if (source === 'upload' || source === 'skener') return <CloudUploadOutlined />
  return <InboxOutlined />
}

const formatDate = (value: string) => new Date(value).toLocaleDateString('hr-HR', {
  day: '2-digit',
  month: '2-digit',
})

const formatDateInput = (value: string) => {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? '' : date.toISOString().slice(0, 10)
}

function AssignmentPanel({
  invoice,
  position,
  total,
  canManage,
  lookups,
  lookupError,
  error,
  onAssign,
  onReject,
  onSkip,
  onErrorClear,
}: AssignmentPanelProps) {
  const [assignment, setAssignment] = useState<InboxAssignment>({
    projectCode: invoice.projectCode ?? '',
    costPlaceCode: invoice.costPlaceCode ?? '',
    partnerId: invoice.partnerId ?? '',
    assignedToUserId: invoice.assignedToUserId ?? '',
    approvalDueDate: formatDateInput(invoice.approvalDueDate ?? ''),
    documentType: invoice.documentType || 'URA račun',
    paymentReference: invoice.paymentReference ?? '',
  })
  const [saving, setSaving] = useState(false)
  const [duplicateWarning, setDuplicateWarning] = useState('')
  const rememberedPartnerId = lookups?.knownSupplierPartners.find(
    (item) => item.supplierOib === invoice.supplierOib,
  )?.partnerId ?? ''
  const selectedPartnerId = assignment.partnerId || rememberedPartnerId

  const runAction = async (action: () => Promise<void>) => {
    setSaving(true)
    onErrorClear()
    try {
      await action()
    } finally {
      setSaving(false)
    }
  }

  const assignInvoice = async (confirmDuplicate: boolean) => {
    const result = await onAssign(invoice, {
      ...assignment,
      partnerId: selectedPartnerId,
    }, confirmDuplicate)
    if (result.duplicateWarning) setDuplicateWarning(result.duplicateWarning)
    else setDuplicateWarning('')
  }

  return (
    <Card className="dms-inbox-assignment" elevation={0}>
      <Box className="dms-inbox-assignment-heading">
        <Typography component="h2">Dodjela dokumenta</Typography>
        <Typography>{position} od {total}</Typography>
      </Box>
      {error && <Box className="dms-error" role="alert">{error}</Box>}
      {lookupError && <Alert severity="error">{lookupError}</Alert>}
      <Box className="dms-inbox-preview">
        {invoice.storagePath ? (
          <iframe
            title={`Pregled računa ${invoice.invoiceNumber}`}
            src={`${apiBaseUrl}/api/dms/ura/${invoice.id}/file`}
          />
        ) : (
          <>
            <PictureAsPdfOutlined />
            <Typography>Pregled PDF-a</Typography>
          </>
        )}
      </Box>
      <Box className="dms-inbox-ocr-summary">
        <Typography className="dms-inbox-ocr-heading">Podaci računa</Typography>
        <Box className="dms-inbox-ocr-fields">
          <Typography><strong>Broj:</strong> {invoice.invoiceNumber}</Typography>
          <Typography><strong>Datum:</strong> {formatDate(invoice.invoiceDate)}</Typography>
          <Typography><strong>Dospijeće:</strong> {formatDate(invoice.dueDate)}</Typography>
          <Typography><strong>Neto:</strong> {invoice.netAmount.toLocaleString('hr-HR')} €</Typography>
          <Typography><strong>PDV:</strong> {invoice.vatAmount.toLocaleString('hr-HR')} €</Typography>
          <Typography><strong>Ukupno:</strong> {invoice.grossAmount.toLocaleString('hr-HR')} €</Typography>
          <Typography><strong>IBAN:</strong> {invoice.iban || '—'}</Typography>
          <Typography><strong>Poziv:</strong> {invoice.paymentReference || '—'}</Typography>
        </Box>
      </Box>
      <Box className="dms-inbox-form">
        <TextField
          label="Vrsta dokumenta"
          select
          size="small"
          value={assignment.documentType}
          onChange={(event) => setAssignment((value) => ({
            ...value,
            documentType: event.target.value,
          }))}
          disabled={!canManage}
        >
          <MenuItem value="URA račun">URA račun</MenuItem>
        </TextField>
        <TextField
          label="Radni nalog"
          size="small"
          value={assignment.projectCode}
          onChange={(event) => setAssignment((value) => ({
            ...value,
            projectCode: event.target.value,
          }))}
          disabled={!canManage}
        />
        <TextField
          label="Partner"
          helperText={`Prepoznat OIB: ${invoice.supplierOib}`}
          select
          size="small"
          value={selectedPartnerId}
          onChange={(event) => setAssignment((value) => ({
            ...value,
            partnerId: event.target.value,
          }))}
          disabled={!canManage || !lookups?.partners.length}
        >
          <MenuItem value="" disabled>Odaberite partnera</MenuItem>
          {lookups?.partners.map((partner) => (
            <MenuItem key={partner.id} value={partner.id}>
              {partner.name}{partner.taxNumber ? ` · ${partner.taxNumber}` : ''}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Osoba za ovjeru"
          select
          size="small"
          value={assignment.assignedToUserId}
          onChange={(event) => setAssignment((value) => ({
            ...value,
            assignedToUserId: event.target.value,
          }))}
          disabled={!canManage || !lookups?.approvers.length}
        >
          <MenuItem value="" disabled>Odaberite osobu</MenuItem>
          {lookups?.approvers.map((approver) => (
            <MenuItem key={approver.id} value={approver.id}>{approver.displayName}</MenuItem>
          ))}
        </TextField>
        <TextField
          label="Vrsta troška"
          size="small"
          value={assignment.costPlaceCode}
          onChange={(event) => setAssignment((value) => ({
            ...value,
            costPlaceCode: event.target.value,
          }))}
          disabled={!canManage}
        />
        <TextField
          label="Rok ovjere"
          size="small"
          type="date"
          value={assignment.approvalDueDate}
          onChange={(event) => setAssignment((value) => ({
            ...value,
            approvalDueDate: event.target.value,
          }))}
          slotProps={{ inputLabel: { shrink: true } }}
          disabled={!canManage}
        />
      </Box>
      <Box className="dms-inbox-actions">
        <Button
          className="dms-inbox-reject"
          disabled={!canManage || saving}
          onClick={() => void runAction(() => onReject(invoice))}
        >
          Odbaci
        </Button>
        <Button
          className="dms-inbox-skip"
          disabled={saving || total < 2}
          onClick={onSkip}
        >
          Preskoči
        </Button>
        <Button
          className="dms-inbox-assign"
          disabled={!canManage || saving || !lookups
            || !assignment.projectCode.trim()
            || !assignment.costPlaceCode.trim()
            || !assignment.partnerId
            || !assignment.assignedToUserId
            || !assignment.approvalDueDate}
          onClick={() => void runAction(() => assignInvoice(false))}
        >
          Dodijeli
        </Button>
      </Box>
      <Dialog
        open={Boolean(duplicateWarning)}
        onClose={() => {
          if (!saving) setDuplicateWarning('')
        }}
      >
        <DialogTitle>Mogući duplikat računa</DialogTitle>
        <DialogContent>
          <Typography>{duplicateWarning}</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDuplicateWarning('')} disabled={saving}>Odustani</Button>
          <Button onClick={() => void runAction(() => assignInvoice(true))} disabled={saving}>
            {saving ? 'Dodjeljujem…' : 'Ipak dodijeli'}
          </Button>
        </DialogActions>
      </Dialog>
    </Card>
  )
}

export default function DmsInbox({
  invoices,
  canManage,
  error,
  onAssign,
  onReject,
  onErrorClear,
  onSessionExpired,
}: DmsInboxProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [lookups, setLookups] = useState<DmsInboxLookups | null>(null)
  const [lookupError, setLookupError] = useState('')
  const selectedInvoice = invoices.find((invoice) => invoice.id === selectedId)
    ?? invoices[0]
    ?? null
  const selectedIndex = selectedInvoice
    ? invoices.findIndex((invoice) => invoice.id === selectedInvoice.id)
    : -1

  const selectNext = () => {
    if (invoices.length < 2 || !selectedInvoice) return
    setSelectedId(invoices[(selectedIndex + 1) % invoices.length].id)
  }

  useEffect(() => {
    let cancelled = false
    void apiFetch('/api/dms/inbox/lookups')
      .then(async (response) => {
        if (response.status === 401) {
          onSessionExpired()
          throw new Error('Prijava je istekla.')
        }
        if (!response.ok) throw new Error('Popise partnera i ovjeravatelja nije moguće učitati.')
        return await response.json() as DmsInboxLookups
      })
      .then((result) => {
        if (!cancelled) {
          setLookups(result)
          setLookupError('')
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setLookupError(loadError instanceof Error
            ? loadError.message
            : 'Popise partnera i ovjeravatelja nije moguće učitati.')
        }
      })

    return () => {
      cancelled = true
    }
  }, [onSessionExpired])

  return (
    <Box className="dms-inbox-layout">
      <Card className="dms-inbox-queue" elevation={0}>
        <Box className="dms-inbox-list-heading">
          <Typography>Za obradu</Typography>
          <Typography>Izvor</Typography>
        </Box>
        <Box className="dms-inbox-list">
          {invoices.map((invoice) => {
            const source = sourceLabel(invoice.source)
            return (
              <Button
                key={invoice.id}
                className={selectedInvoice?.id === invoice.id
                  ? 'dms-inbox-item selected'
                  : 'dms-inbox-item'}
                onClick={() => setSelectedId(invoice.id)}
              >
                <Box className="dms-inbox-item-copy">
                  <Typography className="dms-inbox-item-title">
                    Račun {invoice.invoiceNumber} · {invoice.supplierName}
                  </Typography>
                  <Typography className="dms-inbox-item-detail">
                    {invoice.grossAmount.toLocaleString('hr-HR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })} € · {formatDate(invoice.dueDate)}
                  </Typography>
                </Box>
                {invoice.status === 'Vraćeno' && (
                  <Typography className="dms-inbox-returned">Vraćeno</Typography>
                )}
                <Box className="dms-inbox-source">
                  {sourceIcon(source)}
                  <Typography>{source}</Typography>
                </Box>
              </Button>
            )
          })}
          {invoices.length === 0 && (
            <Typography className="dms-inbox-empty">
              Nema novih dokumenata za obradu.
            </Typography>
          )}
        </Box>
      </Card>

      {selectedInvoice ? (
        <AssignmentPanel
          key={selectedInvoice.id}
          invoice={selectedInvoice}
          position={selectedIndex + 1}
          total={invoices.length}
          canManage={canManage}
          lookups={lookups}
          lookupError={lookupError}
          error={error}
          onAssign={onAssign}
          onReject={onReject}
          onSkip={selectNext}
          onErrorClear={onErrorClear}
        />
      ) : (
        <Card className="dms-inbox-assignment dms-inbox-no-selection" elevation={0}>
          <PictureAsPdfOutlined />
          <Typography>Odaberite dokument za obradu.</Typography>
        </Card>
      )}
    </Box>
  )
}
