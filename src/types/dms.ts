export type DmsSummary = {
  total: number
  addedThisMonth: number
  awaitingApproval: number
  received: number
  sorting: number
  myTasks: number
  archived: number
}

export type DmsIncomingInvoice = {
  id: string
  documentType: string
  invoiceNumber: string
  supplierName: string
  supplierOib: string
  iban?: string
  paymentReference?: string
  invoiceDate: string
  dueDate: string
  netAmount: number
  vatAmount: number
  grossAmount: number
  paidAmount?: number | null
  paidAt?: string | null
  partnerId?: string | null
  projectCode?: string
  costPlaceCode?: string
  status: string
  assignedTo?: string
  assignedToUserId?: string | null
  assignedBy?: string | null
  assignedAt?: string | null
  approvalDueDate?: string | null
  approvedBy?: string | null
  approvedAt?: string | null
  approvalComment?: string | null
  costEstimateLine?: string | null
  contractReference?: string | null
  purchaseOrderReference?: string | null
  reverseCharge?: boolean
  dmsCategoryId?: string | null
  dmsDocumentId?: string | null
  dmsCaseId?: string | null
  source?: string
  storagePath?: string
  createdAt: string
}

export type DmsPartnerOption = {
  id: string
  name: string
  taxNumber: string | null
}

export type DmsApproverOption = {
  id: string
  displayName: string
}

export type DmsInboxLookups = {
  partners: DmsPartnerOption[]
  approvers: DmsApproverOption[]
  knownSupplierPartners: Array<{
    supplierOib: string
    partnerId: string
  }>
}
