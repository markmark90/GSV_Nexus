import { useCallback, useEffect, useState } from 'react'
import type { ReactElement } from 'react'
import {
  AssignmentOutlined,
  CheckCircleOutlineRounded,
  ChevronRightRounded,
  CloudUploadOutlined,
  CreateNewFolderOutlined,
  FactCheckOutlined,
  FolderOutlined,
  GridViewRounded,
  HistoryOutlined,
  InboxOutlined,
  MoreVertRounded,
  PictureAsPdfOutlined,
  SearchRounded,
  TuneRounded,
  UndoRounded,
  ViewListRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Card,
  Checkbox,
  Divider,
  FormControlLabel,
  IconButton,
  InputBase,
  LinearProgress,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  MenuItem,
  Stack,
  Typography,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  TextField,
} from '@mui/material'
import { apiBaseUrl, apiFetch } from '../api/apiClient'
import type { DmsIncomingInvoice, DmsSummary } from '../types/dms'
import type { LocalUser } from '../types/auth'
import DmsInbox, {
  type InboxAssignment,
  type InboxAssignmentResult,
} from '../components/dms/DmsInbox'
import '../styles/dms.css'

type DmsPageProps = {
  currentUser: LocalUser
  activeSection: string
  onSectionChange: (section: string) => void
  onSessionExpired: () => void
}

type DmsCategoryItem = {
  title: string
  count: number | null
  countKey?: keyof DmsSummary
  icon: ReactElement
  filterSection?: string
}

const dmsCategories: DmsCategoryItem[] = [
  {
    title: 'Ulazna pošta',
    count: null,
    countKey: 'received',
    icon: <InboxOutlined />,
    filterSection: 'Ulazna pošta',
  },
  {
    title: 'Moje ovjere',
    count: null,
    countKey: 'awaitingApproval',
    icon: <FactCheckOutlined />,
    filterSection: 'Moje ovjere',
  },
  { title: 'Računi', count: null, countKey: 'total', icon: <PictureAsPdfOutlined /> },
  { title: 'e-Računi', count: null, icon: <CloudUploadOutlined /> },
  { title: 'Ugovori i ostalo', count: null, icon: <FolderOutlined /> },
  {
    title: 'Arhiva',
    count: null,
    countKey: 'archived',
    icon: <HistoryOutlined />,
    filterSection: 'Arhiva',
  },
]

const emptySummary: DmsSummary = {
  total: 0,
  addedThisMonth: 0,
  awaitingApproval: 0,
  received: 0,
  sorting: 0,
  myTasks: 0,
  archived: 0,
}

export default function DmsPage({
  currentUser,
  activeSection,
  onSectionChange,
  onSessionExpired,
}: DmsPageProps) {
  const [incomingInvoices, setIncomingInvoices] = useState<DmsIncomingInvoice[]>([])
  const [selectedInvoice, setSelectedInvoice] = useState<DmsIncomingInvoice | null>(null)
  const [invoiceToReturn, setInvoiceToReturn] = useState<DmsIncomingInvoice | null>(null)
  const [returnComment, setReturnComment] = useState('')
  const [returningInvoice, setReturningInvoice] = useState(false)
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [dmsError, setDmsError] = useState('')
  const [newInvoiceNumber, setNewInvoiceNumber] = useState('')
  const [newInvoiceSupplier, setNewInvoiceSupplier] = useState('')
  const [newInvoiceOib, setNewInvoiceOib] = useState('')
  const [newInvoiceIban, setNewInvoiceIban] = useState('')
  const [newInvoicePaymentReference, setNewInvoicePaymentReference] = useState('')
  const [newInvoiceDate, setNewInvoiceDate] = useState(() => new Date().toISOString().slice(0, 10))
  const [newInvoiceDueDate, setNewInvoiceDueDate] = useState(
    () => new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
  )
  const [newInvoiceProject, setNewInvoiceProject] = useState('')
  const [newInvoiceCostPlace, setNewInvoiceCostPlace] = useState('')
  const [newInvoiceCostEstimateLine, setNewInvoiceCostEstimateLine] = useState('')
  const [newInvoiceContract, setNewInvoiceContract] = useState('')
  const [newInvoicePurchaseOrder, setNewInvoicePurchaseOrder] = useState('')
  const [newInvoiceReverseCharge, setNewInvoiceReverseCharge] = useState(false)
  const [newInvoiceSource, setNewInvoiceSource] = useState('e-mail')
  const [newInvoiceNet, setNewInvoiceNet] = useState('')
  const [newInvoiceVat, setNewInvoiceVat] = useState('')
  const [newInvoiceGross, setNewInvoiceGross] = useState('')
  const [invoiceFile, setInvoiceFile] = useState<File | null>(null)
  const [invoiceStoragePath, setInvoiceStoragePath] = useState('')
  const [invoicePreviewError, setInvoicePreviewError] = useState('')
  const [attachingInvoiceFile, setAttachingInvoiceFile] = useState(false)
  const [dmsSearch, setDmsSearch] = useState('')
  const [dmsPage, setDmsPage] = useState(1)
  const [dmsSummary, setDmsSummary] = useState<DmsSummary>(emptySummary)

  const fetchDms = useCallback(async () => {
    const params = new URLSearchParams()
    if (dmsSearch.trim()) params.set('search', dmsSearch.trim())
    const activeCategory = dmsCategories.find((category) => category.title === activeSection)
    if (activeCategory?.filterSection) params.set('section', activeCategory.filterSection)

    const [casesResponse, summaryResponse] = await Promise.all([
      apiFetch(`/api/dms/ura?${params}`),
      apiFetch('/api/dms/summary'),
    ])

    if (casesResponse.status === 401 || summaryResponse.status === 401) {
      onSessionExpired()
    }
    if (casesResponse.status === 403 || summaryResponse.status === 403) {
      throw new Error('Nemate dodijeljen pristup DMS-u.')
    }
    if (!casesResponse.ok || !summaryResponse.ok) {
      throw new Error('DMS API nije dostupan.')
    }

    const [cases, summary] = await Promise.all([
      casesResponse.json() as Promise<DmsIncomingInvoice[]>,
      summaryResponse.json() as Promise<DmsSummary>,
    ])
    return { cases, summary }
  }, [activeSection, dmsSearch, onSessionExpired])

  useEffect(() => {
    let cancelled = false
    const load = async () => {
      try {
        const { cases, summary } = await fetchDms()
        if (!cancelled) {
          setIncomingInvoices(cases)
          setDmsSummary(summary)
        }
      } catch (error) {
        if (!cancelled) {
          setDmsError(error instanceof Error ? error.message : 'DMS API nije dostupan.')
        }
      }
    }

    void load()

    return () => {
      cancelled = true
    }
  }, [fetchDms])

  const refreshDmsCases = async () => {
    const { cases, summary } = await fetchDms()
    setIncomingInvoices(cases)
    setDmsSummary(summary)
    setDmsError('')
  }

  const dmsPageSize = 5
  const dmsPageCount = Math.max(1, Math.ceil(incomingInvoices.length / dmsPageSize))
  const visibleIncomingInvoices = incomingInvoices.slice(
    (dmsPage - 1) * dmsPageSize,
    dmsPage * dmsPageSize,
  )

  const createIncomingInvoice = async () => {
    setDmsError('')

    try {
      let storagePath = ''
      if (invoiceFile) {
        const uploadForm = new FormData()
        uploadForm.append('file', invoiceFile)
        const uploadResponse = await apiFetch('/api/dms/ura/upload', {
          method: 'POST',
          body: uploadForm,
        })

        if (!uploadResponse.ok) {
          const problem = await uploadResponse.json()
          setDmsError(problem.message || 'Datoteka nije moguće prenijeti.')
          return
        }

        const uploaded = await uploadResponse.json() as { storagePath: string }
        storagePath = uploaded.storagePath
      }

      const response = await apiFetch('/api/dms/ura', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          invoiceNumber: newInvoiceNumber,
          supplierName: newInvoiceSupplier,
          supplierOib: newInvoiceOib,
          iban: newInvoiceIban || null,
          paymentReference: newInvoicePaymentReference || null,
          invoiceDate: new Date(`${newInvoiceDate}T00:00:00`).toISOString(),
          dueDate: new Date(`${newInvoiceDueDate}T00:00:00`).toISOString(),
          netAmount: Number(newInvoiceNet || 0),
          vatAmount: Number(newInvoiceVat || 0),
          grossAmount: Number(newInvoiceGross || 0),
          projectCode: newInvoiceProject || null,
          costPlaceCode: newInvoiceCostPlace || null,
          costEstimateLine: newInvoiceCostEstimateLine || null,
          contractReference: newInvoiceContract || null,
          purchaseOrderReference: newInvoicePurchaseOrder || null,
          reverseCharge: newInvoiceReverseCharge,
          documentType: 'URA račun',
          source: newInvoiceSource,
          storagePath: storagePath || null,
        }),
      })

      if (!response.ok) {
        const problem = await response.json()
        setDmsError(problem.message || problem.title || 'Račun nije moguće evidentirati.')
        return
      }

      setCreateDialogOpen(false)
      setNewInvoiceNumber('')
      setNewInvoiceSupplier('')
      setNewInvoiceOib('')
      setNewInvoiceIban('')
      setNewInvoicePaymentReference('')
      setNewInvoiceDate(new Date().toISOString().slice(0, 10))
      setNewInvoiceDueDate(new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10))
      setNewInvoiceProject('')
      setNewInvoiceCostPlace('')
      setNewInvoiceCostEstimateLine('')
      setNewInvoiceContract('')
      setNewInvoicePurchaseOrder('')
      setNewInvoiceReverseCharge(false)
      setNewInvoiceSource('e-mail')
      setNewInvoiceNet('')
      setNewInvoiceVat('')
      setNewInvoiceGross('')
      setInvoiceFile(null)
      setInvoiceStoragePath('')
      await refreshDmsCases()
    } catch (error) {
      setDmsError(error instanceof Error ? error.message : 'Račun nije moguće evidentirati.')
    }
  }

  const transitionIncomingInvoice = async (
    invoiceId: string,
    nextStatus: string,
    assignment?: InboxAssignment,
    comment?: string,
    confirmDuplicate = false,
  ): Promise<InboxAssignmentResult> => {
    setDmsError('')
    try {
      const response = await apiFetch(`/api/dms/ura/${invoiceId}/transition`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: nextStatus,
          comment: comment ?? `Prijelaz URA toka: → ${nextStatus}`,
          documentType: assignment?.documentType,
          partnerId: assignment?.partnerId || null,
          assignedToUserId: assignment?.assignedToUserId || null,
          projectCode: assignment?.projectCode,
          costPlaceCode: assignment?.costPlaceCode,
          approvalDueDate: assignment?.approvalDueDate || null,
          paymentReference: assignment?.paymentReference || null,
          confirmDuplicate,
        }),
      })

      if (!response.ok) {
        const problem = await response.json() as {
          duplicateWarning?: boolean
          message?: string
          detail?: string
          title?: string
          errors?: Record<string, string[]>
        }
        if (response.status === 409 && problem.duplicateWarning && problem.message) {
          return { success: false, duplicateWarning: problem.message }
        }
        const validationMessage = Object.values(problem.errors ?? {})[0]?.[0]
        setDmsError(problem.message || problem.detail || validationMessage || problem.title || 'Prijelaz nije dopušten.')
        return { success: false }
      }

      await refreshDmsCases()
      return { success: true }
    } catch (error) {
      setDmsError(error instanceof Error ? error.message : 'Prijelaz nije dopušten.')
      return { success: false }
    }
  }

  const attachInvoiceFile = async (invoice: DmsIncomingInvoice, file: File) => {
    setInvoicePreviewError('')
    setAttachingInvoiceFile(true)
    const form = new FormData()
    form.append('file', file)

    try {
      const response = await apiFetch(`/api/dms/ura/${invoice.id}/file`, {
        method: 'POST',
        body: form,
      })

      if (!response.ok) {
        const problem = await response.json()
        setInvoicePreviewError(problem.message || 'Datoteku nije moguće priložiti.')
        return
      }

      const updatedInvoice = await response.json() as DmsIncomingInvoice
      setSelectedInvoice(updatedInvoice)
      await refreshDmsCases()
    } catch (error) {
      setInvoicePreviewError(error instanceof Error ? error.message : 'Datoteku nije moguće priložiti.')
    } finally {
      setAttachingInvoiceFile(false)
    }
  }

  return (
    <>
      <Box className="page-heading">
        <Box>
          <Typography className="eyebrow">GSV GRADIX · DMS</Typography>
          <Typography component="h1">Dokumentni sustav</Typography>
        </Box>
        <Stack direction="row" spacing={1}>
          <Button className="secondary-action" startIcon={<CreateNewFolderOutlined />}>Nova mapa</Button>
          {currentUser.hasUraPermission && (
            <Button
              className="primary-action"
              startIcon={<CloudUploadOutlined />}
              onClick={() => setCreateDialogOpen(true)}
            >
              Unos ulaznog računa
            </Button>
          )}
        </Stack>
      </Box>

      <Box className="dms-layout">
        <Card className="dms-sidebar" elevation={0}>
          <Box className="dms-sidebar-heading">
            <Typography>DMS</Typography>
            <IconButton><MoreVertRounded /></IconButton>
          </Box>
          <List disablePadding className="dms-category-list">
            {dmsCategories.map((category) => (
              <ListItemButton
                key={category.title}
                className={activeSection === category.title ? 'dms-category active' : 'dms-category'}
                onClick={() => {
                  onSectionChange(category.title)
                  setDmsPage(1)
                  setDmsError('')
                }}
              >
                <ListItemIcon>{category.icon}</ListItemIcon>
                <ListItemText primary={category.title} />
                {(category.countKey !== undefined || category.count !== null) && (
                  <Typography className="category-count">
                    {category.countKey ? dmsSummary[category.countKey] : category.count}
                  </Typography>
                )}
              </ListItemButton>
            ))}
          </List>
          <Divider />
          <Box className="storage-block">
            <Box>
              <Typography className="storage-title">Pohrana dokumenata</Typography>
              <Typography className="storage-value">68,4 GB od 100 GB</Typography>
            </Box>
            <LinearProgress variant="determinate" value={68} />
          </Box>
        </Card>

        <Box className="dms-main">
          {activeSection === 'Ulazna pošta' ? (
            <DmsInbox
              invoices={incomingInvoices}
              canManage={currentUser.hasUraPermission || currentUser.isAdministrator}
              error={dmsError}
              onAssign={async (invoice, assignment, confirmDuplicate) => {
                return await transitionIncomingInvoice(
                  invoice.id,
                  'Na ovjeri',
                  assignment,
                  undefined,
                  confirmDuplicate,
                )
              }}
              onReject={async (invoice) => {
                await transitionIncomingInvoice(invoice.id, 'Odbačeno')
              }}
              onErrorClear={() => setDmsError('')}
              onSessionExpired={onSessionExpired}
            />
          ) : (
            <>
          <Box className="dms-lifecycle" aria-label="Životni ciklus dokumenta">
            {['Pristiglo', 'Na ovjeri', 'Ovjereno', 'Za plaćanje', 'Plaćeno', 'Arhivirano'].map((step, index) => (
              <Box className="lifecycle-step" key={step}>
                <span>{index + 1}</span>
                <Typography>{step}</Typography>
              </Box>
            ))}
          </Box>
          <Box className="dms-stats">
            <Card elevation={0}>
              <Box className="dms-stat-icon blue"><FolderOutlined /></Box>
              <Box>
                <Typography className="dms-stat-value">{dmsSummary.total}</Typography>
                <Typography className="dms-stat-label">Ulazni računi</Typography>
              </Box>
            </Card>
            <Card elevation={0}>
              <Box className="dms-stat-icon orange"><CloudUploadOutlined /></Box>
              <Box>
                <Typography className="dms-stat-value">{dmsSummary.addedThisMonth}</Typography>
                <Typography className="dms-stat-label">Dodano ovaj mjesec</Typography>
              </Box>
            </Card>
            <Card elevation={0}>
              <Box className="dms-stat-icon green"><AssignmentOutlined /></Box>
              <Box>
                <Typography className="dms-stat-value">{dmsSummary.awaitingApproval}</Typography>
                <Typography className="dms-stat-label">Čeka odobravanje</Typography>
              </Box>
            </Card>
          </Box>

          <Card className="dms-table-card" elevation={0}>
            {dmsError && <Box className="dms-error" role="alert">{dmsError}</Box>}
            <Box className="dms-table-toolbar">
              <Box className="dms-filter-search">
                <SearchRounded />
                <InputBase
                  placeholder="Pretraži dokumente"
                  value={dmsSearch}
                  onChange={(event) => {
                    setDmsSearch(event.target.value)
                    setDmsPage(1)
                    setDmsError('')
                  }}
                />
              </Box>
              <Stack direction="row" spacing={1}>
                <Button className="dms-filter-button" startIcon={<TuneRounded />}>Filtri</Button>
                <IconButton className="dms-view-button active-view"><ViewListRounded /></IconButton>
                <IconButton className="dms-view-button"><GridViewRounded /></IconButton>
              </Stack>
            </Box>
            <Box className="dms-table">
              <Box className="dms-table-row dms-table-head">
                <span>DOBAVLJAČ / RAČUN</span>
                <span>PROJEKT / TROŠKOVNO MJESTO</span>
                <span>DOSPIJEĆE</span>
                <span>STATUS</span>
                <span></span>
              </Box>
              {visibleIncomingInvoices.map((invoice) => (
                <Box className="dms-table-row" key={invoice.id}>
                  <Box
                    className="dms-document-name dms-invoice-open"
                    role="button"
                    tabIndex={0}
                    aria-label={`Otvori račun ${invoice.invoiceNumber}`}
                    onClick={() => {
                      setInvoicePreviewError('')
                      setSelectedInvoice(invoice)
                    }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        setInvoicePreviewError('')
                        setSelectedInvoice(invoice)
                      }
                    }}
                  >
                    <Box className="document-type pdf"><PictureAsPdfOutlined /></Box>
                    <Box>
                      <Typography>{invoice.supplierName}</Typography>
                      <Typography>Račun {invoice.invoiceNumber} · {invoice.supplierOib}</Typography>
                    </Box>
                  </Box>
                  <Box className="dms-document-partner">
                    <Typography>{invoice.projectCode || 'Bez dodjele'}</Typography>
                    <Typography>{invoice.costPlaceCode || '-'}</Typography>
                  </Box>
                  <Typography className="dms-document-date">
                    {new Date(invoice.dueDate).toLocaleDateString('hr-HR')}
                  </Typography>
                  <Box>
                    <span className={`document-status ${invoice.status === 'Ovjereno' || invoice.status === 'Plaćeno' ? 'approved' : invoice.status === 'Vraćeno' || invoice.status === 'Odbačeno' ? 'pending' : invoice.status === 'Za plaćanje' ? 'processing' : 'draft'}`}>
                      {invoice.status}
                    </span>
                  </Box>
                  <Stack direction="row" sx={{ justifyContent: 'flex-end' }}>
                    {invoice.status === 'Na ovjeri'
                      && (currentUser.isAdministrator || invoice.assignedToUserId === currentUser.id) && (
                      <>
                        <IconButton
                          className="document-menu"
                          aria-label={`Ovjeri račun ${invoice.invoiceNumber}`}
                          title="Ovjereno"
                          onClick={(event) => {
                            event.stopPropagation()
                            void transitionIncomingInvoice(invoice.id, 'Ovjereno')
                          }}
                        >
                          <CheckCircleOutlineRounded />
                        </IconButton>
                        <IconButton
                          className="document-menu"
                          aria-label={`Vrati račun ${invoice.invoiceNumber}`}
                          title="Vrati s komentarom"
                          onClick={(event) => {
                            event.stopPropagation()
                            setReturnComment('')
                            setInvoiceToReturn(invoice)
                          }}
                        >
                          <UndoRounded />
                        </IconButton>
                      </>
                    )}
                    {(currentUser.hasUraPermission || currentUser.isAdministrator)
                      && ['Ovjereno', 'Za plaćanje', 'Plaćeno'].includes(invoice.status) && (
                      <IconButton
                        className="document-menu"
                        aria-label={`Sljedeći korak za račun ${invoice.invoiceNumber}`}
                        title={invoice.status === 'Ovjereno'
                          ? 'Za plaćanje'
                          : invoice.status === 'Za plaćanje'
                            ? 'Označi plaćenim'
                            : 'Arhiviraj'}
                        onClick={(event) => {
                          event.stopPropagation()
                          const nextStatus = invoice.status === 'Ovjereno'
                            ? 'Za plaćanje'
                            : invoice.status === 'Za plaćanje'
                              ? 'Plaćeno'
                              : 'Arhivirano'
                          void transitionIncomingInvoice(invoice.id, nextStatus)
                        }}
                      >
                        <ChevronRightRounded />
                      </IconButton>
                    )}
                  </Stack>
                </Box>
              ))}
            </Box>
            <Box className="dms-table-footer">
              <Typography>
                {incomingInvoices.length === 0
                  ? 'Nema zaprimljenih računa'
                  : `Prikazano ${(dmsPage - 1) * dmsPageSize + 1}–${Math.min(dmsPage * dmsPageSize, incomingInvoices.length)} od ${incomingInvoices.length}`}
              </Typography>
              <Stack direction="row" spacing={0.5}>
                <Button
                  className="pagination-button"
                  disabled={dmsPage === 1}
                  onClick={() => setDmsPage((page) => Math.max(1, page - 1))}
                >
                  ‹
                </Button>
                {Array.from({ length: dmsPageCount }, (_, index) => index + 1).map((page) => (
                  <Button
                    key={page}
                    className={page === dmsPage ? 'pagination-button active' : 'pagination-button'}
                    onClick={() => setDmsPage(page)}
                  >
                    {page}
                  </Button>
                ))}
                <Button
                  className="pagination-button"
                  disabled={dmsPage === dmsPageCount}
                  onClick={() => setDmsPage((page) => Math.min(dmsPageCount, page + 1))}
                >
                  ›
                </Button>
              </Stack>
            </Box>
          </Card>
            </>
          )}
        </Box>
      </Box>

      <Dialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Novi ulazni račun</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
          <TextField label="Broj računa" value={newInvoiceNumber} onChange={(event) => setNewInvoiceNumber(event.target.value)} fullWidth required />
          <TextField label="Dobavljač" value={newInvoiceSupplier} onChange={(event) => setNewInvoiceSupplier(event.target.value)} fullWidth required />
          <TextField label="OIB dobavljača" value={newInvoiceOib} onChange={(event) => setNewInvoiceOib(event.target.value)} fullWidth required />
          <TextField label="IBAN" value={newInvoiceIban} onChange={(event) => setNewInvoiceIban(event.target.value)} fullWidth />
          <TextField label="Poziv na broj" value={newInvoicePaymentReference} onChange={(event) => setNewInvoicePaymentReference(event.target.value)} fullWidth />
          <TextField
            label="Datum računa"
            type="date"
            value={newInvoiceDate}
            onChange={(event) => setNewInvoiceDate(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
            required
          />
          <TextField
            label="Datum dospijeća"
            type="date"
            value={newInvoiceDueDate}
            onChange={(event) => setNewInvoiceDueDate(event.target.value)}
            slotProps={{ inputLabel: { shrink: true } }}
            fullWidth
            required
          />
          <TextField label="Gradilište / projekt" value={newInvoiceProject} onChange={(event) => setNewInvoiceProject(event.target.value)} fullWidth />
          <TextField label="Vrsta troška" value={newInvoiceCostPlace} onChange={(event) => setNewInvoiceCostPlace(event.target.value)} fullWidth />
          <TextField
            label="Izvor"
            select
            value={newInvoiceSource}
            onChange={(event) => setNewInvoiceSource(event.target.value)}
            fullWidth
          >
            <MenuItem value="e-mail">E-mail</MenuItem>
            <MenuItem value="e-račun">e-Račun</MenuItem>
            <MenuItem value="skener">Skener</MenuItem>
            <MenuItem value="upload">Upload</MenuItem>
          </TextField>
          <Box sx={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 2 }}>
            <TextField label="Neto" type="number" value={newInvoiceNet} onChange={(event) => setNewInvoiceNet(event.target.value)} required />
            <TextField label="PDV" type="number" value={newInvoiceVat} onChange={(event) => setNewInvoiceVat(event.target.value)} required />
            <TextField label="Bruto" type="number" value={newInvoiceGross} onChange={(event) => setNewInvoiceGross(event.target.value)} required />
          </Box>
          <TextField label="Stavka troškovnika" value={newInvoiceCostEstimateLine} onChange={(event) => setNewInvoiceCostEstimateLine(event.target.value)} fullWidth />
          <TextField label="Ugovor" value={newInvoiceContract} onChange={(event) => setNewInvoiceContract(event.target.value)} fullWidth />
          <TextField label="Narudžbenica" value={newInvoicePurchaseOrder} onChange={(event) => setNewInvoicePurchaseOrder(event.target.value)} fullWidth />
          <FormControlLabel
            control={
              <Checkbox
                checked={newInvoiceReverseCharge}
                onChange={(event) => setNewInvoiceReverseCharge(event.target.checked)}
              />
            }
            label="Prijenos porezne obveze"
          />
          <Button
            component="label"
            variant="outlined"
            sx={{ justifyContent: 'flex-start', textTransform: 'none' }}
          >
            {invoiceFile ? invoiceFile.name : 'Odaberite račun (PDF, XML, slika)'}
            <input
              type="file"
              hidden
              accept=".pdf,.xml,.png,.jpg,.jpeg,.tif,.tiff,application/pdf,application/xml,text/xml,image/*"
              onChange={(event) => {
                const file = event.target.files?.[0] ?? null
                setInvoiceFile(file)
                setInvoiceStoragePath(file ? file.name : '')
                if (file) setNewInvoiceSource('upload')
              }}
            />
          </Button>
          {invoiceStoragePath && (
            <Typography sx={{ color: '#7b8798', fontSize: 11 }}>
              Odabrano za prijenos: {invoiceStoragePath}
            </Typography>
          )}
          {dmsError && <Typography role="alert" color="error">{dmsError}</Typography>}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setCreateDialogOpen(false)}>Odustani</Button>
          <Button
            variant="contained"
            onClick={() => void createIncomingInvoice()}
            disabled={!newInvoiceNumber.trim() || !newInvoiceSupplier.trim() || !newInvoiceOib.trim()}
          >
            Zaprimiti račun
          </Button>
        </DialogActions>
      </Dialog>

      <Dialog
        open={selectedInvoice !== null}
        onClose={() => setSelectedInvoice(null)}
        fullWidth
        maxWidth="lg"
      >
        {selectedInvoice && (
          <>
            <DialogTitle>Račun {selectedInvoice.invoiceNumber} — {selectedInvoice.supplierName}</DialogTitle>
            <DialogContent dividers>
              <Box className="invoice-preview-details">
                <Box><Typography>Vrsta dokumenta</Typography><strong>{selectedInvoice.documentType}</strong></Box>
                <Box><Typography>Dobavljač</Typography><strong>{selectedInvoice.supplierName}</strong></Box>
                <Box><Typography>OIB</Typography><strong>{selectedInvoice.supplierOib}</strong></Box>
                <Box><Typography>Projekt</Typography><strong>{selectedInvoice.projectCode || 'Nije dodijeljen'}</strong></Box>
                <Box><Typography>Vrsta troška</Typography><strong>{selectedInvoice.costPlaceCode || 'Nije dodijeljena'}</strong></Box>
                <Box><Typography>Datum računa</Typography><strong>{new Date(selectedInvoice.invoiceDate).toLocaleDateString('hr-HR')}</strong></Box>
                <Box><Typography>Dospijeće</Typography><strong>{new Date(selectedInvoice.dueDate).toLocaleDateString('hr-HR')}</strong></Box>
                <Box><Typography>Neto</Typography><strong>{selectedInvoice.netAmount.toLocaleString('hr-HR', { style: 'currency', currency: 'EUR' })}</strong></Box>
                <Box><Typography>PDV</Typography><strong>{selectedInvoice.vatAmount.toLocaleString('hr-HR', { style: 'currency', currency: 'EUR' })}</strong></Box>
                <Box><Typography>Ukupno</Typography><strong>{selectedInvoice.grossAmount.toLocaleString('hr-HR', { style: 'currency', currency: 'EUR' })}</strong></Box>
                <Box><Typography>IBAN</Typography><strong>{selectedInvoice.iban || '—'}</strong></Box>
                <Box><Typography>Poziv na broj</Typography><strong>{selectedInvoice.paymentReference || '—'}</strong></Box>
                <Box><Typography>Osoba za ovjeru</Typography><strong>{selectedInvoice.assignedTo || '—'}</strong></Box>
                <Box>
                  <Typography>Dodijelio / vrijeme</Typography>
                  <strong>
                    {selectedInvoice.assignedBy || '—'}
                    {selectedInvoice.assignedAt
                      ? ` · ${new Date(selectedInvoice.assignedAt).toLocaleString('hr-HR')}`
                      : ''}
                  </strong>
                </Box>
                <Box>
                  <Typography>Rok ovjere</Typography>
                  <strong>
                    {selectedInvoice.approvalDueDate
                      ? new Date(selectedInvoice.approvalDueDate).toLocaleDateString('hr-HR')
                      : '—'}
                  </strong>
                </Box>
                <Box>
                  <Typography>Ovjereno</Typography>
                  <strong>
                    {selectedInvoice.approvedBy || '—'}
                    {selectedInvoice.approvedAt
                      ? ` · ${new Date(selectedInvoice.approvedAt).toLocaleString('hr-HR')}`
                      : ''}
                  </strong>
                </Box>
                <Box><Typography>Komentar ovjere</Typography><strong>{selectedInvoice.approvalComment || '—'}</strong></Box>
                <Box><Typography>Stavka troškovnika</Typography><strong>{selectedInvoice.costEstimateLine || '—'}</strong></Box>
                <Box><Typography>Ugovor</Typography><strong>{selectedInvoice.contractReference || '—'}</strong></Box>
                <Box><Typography>Narudžbenica</Typography><strong>{selectedInvoice.purchaseOrderReference || '—'}</strong></Box>
                <Box><Typography>Prijenos porezne obveze</Typography><strong>{selectedInvoice.reverseCharge ? 'Da' : 'Ne'}</strong></Box>
                <Box>
                  <Typography>Plaćeno</Typography>
                  <strong>
                    {selectedInvoice.paidAt
                      ? `${new Date(selectedInvoice.paidAt).toLocaleDateString('hr-HR')} · ${(selectedInvoice.paidAmount ?? selectedInvoice.grossAmount).toLocaleString('hr-HR', { style: 'currency', currency: 'EUR' })}`
                      : 'Ne'}
                  </strong>
                </Box>
                <Box><Typography>Status</Typography><strong>{selectedInvoice.status}</strong></Box>
              </Box>
              {selectedInvoice.storagePath ? (
                <Box className="invoice-preview-frame">
                  <iframe
                    title={`Pregled računa ${selectedInvoice.invoiceNumber}`}
                    src={`${apiBaseUrl}/api/dms/ura/${selectedInvoice.id}/file`}
                  />
                </Box>
              ) : (
                <Box className="invoice-preview-empty">
                  <Typography>Za ovaj račun još nije spremljena izvorna datoteka.</Typography>
                  {currentUser.hasUraPermission && (
                    <>
                      <Button component="label" variant="outlined" disabled={attachingInvoiceFile}>
                        {attachingInvoiceFile ? 'Prilažem datoteku…' : 'Priloži PDF ili sliku računa'}
                        <input
                          type="file"
                          hidden
                          accept=".pdf,.xml,.png,.jpg,.jpeg,.tif,.tiff,application/pdf,application/xml,text/xml,image/*"
                          onChange={(event) => {
                            const file = event.target.files?.[0]
                            if (file) void attachInvoiceFile(selectedInvoice, file)
                            event.target.value = ''
                          }}
                        />
                      </Button>
                      {invoicePreviewError && (
                        <Typography role="alert" className="invoice-preview-error">{invoicePreviewError}</Typography>
                      )}
                    </>
                  )}
                </Box>
              )}
            </DialogContent>
            <DialogActions>
              {selectedInvoice.storagePath && (
                <Button
                  component="a"
                  href={`${apiBaseUrl}/api/dms/ura/${selectedInvoice.id}/file`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Otvori u novoj kartici
                </Button>
              )}
              <Button onClick={() => setSelectedInvoice(null)}>Zatvori</Button>
            </DialogActions>
          </>
        )}
      </Dialog>

      <Dialog
        open={invoiceToReturn !== null}
        onClose={() => {
          if (!returningInvoice) setInvoiceToReturn(null)
        }}
        fullWidth
        maxWidth="sm"
      >
        <DialogTitle>Vrati račun na doradu</DialogTitle>
        <DialogContent sx={{ display: 'grid', gap: 2, pt: '12px !important' }}>
          <Typography>
            Račun {invoiceToReturn?.invoiceNumber} bit će vraćen u Ulaznu poštu. Unesite komentar za helpdesk.
          </Typography>
          <TextField
            label="Komentar"
            value={returnComment}
            onChange={(event) => setReturnComment(event.target.value)}
            multiline
            minRows={3}
            required
            autoFocus
          />
        </DialogContent>
        <DialogActions>
          <Button
            onClick={() => setInvoiceToReturn(null)}
            disabled={returningInvoice}
          >
            Odustani
          </Button>
          <Button
            color="warning"
            disabled={returningInvoice || !returnComment.trim()}
            onClick={async () => {
              if (!invoiceToReturn) return
              setReturningInvoice(true)
              const result = await transitionIncomingInvoice(
                invoiceToReturn.id,
                'Vraćeno',
                undefined,
                returnComment,
              )
              if (result.success) {
                setInvoiceToReturn(null)
                setReturnComment('')
              }
              setReturningInvoice(false)
            }}
          >
            {returningInvoice ? 'Vraćam…' : 'Vrati helpdesku'}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  )
}
