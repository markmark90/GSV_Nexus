import { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Box,
  Button,
  Card,
  Chip,
  CircularProgress,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from '@mui/material'
import { AddRounded, EditOutlined, PeopleAltOutlined } from '@mui/icons-material'
import { apiFetch } from '../api/apiClient'
import CreateUserDialog from '../components/users/CreateUserDialog'
import type { NewLocalUser } from '../components/users/CreateUserDialog'
import EditUserPermissionsDialog from '../components/users/EditUserPermissionsDialog'
import type { UserPermissionUpdate } from '../components/users/EditUserPermissionsDialog'
import { applicationAccessOptions } from '../constants/applicationPermissions'
import type { LocalUser } from '../types/auth'
import '../styles/users.css'

type UsersPageProps = {
  currentUserId: string
}

export default function UsersPage({ currentUserId }: UsersPageProps) {
  const [users, setUsers] = useState<LocalUser[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [createDialogOpen, setCreateDialogOpen] = useState(false)
  const [editingUser, setEditingUser] = useState<LocalUser | null>(null)

  const loadUsers = useCallback(async () => {
    const response = await apiFetch('/api/admin/users')
    if (!response.ok) throw new Error('Popis korisnika nije moguće učitati.')
    return await response.json() as LocalUser[]
  }, [])

  useEffect(() => {
    let cancelled = false
    void loadUsers()
      .then((result) => {
        if (!cancelled) {
          setUsers(result)
          setError('')
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'Greška pri učitavanju korisnika.')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [loadUsers])

  const createUser = async (user: NewLocalUser) => {
    const response = await apiFetch('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    })
    if (!response.ok) {
      const problem = await response.json()
      throw new Error(
        problem.message
          || problem.errors?.password?.[0]
          || problem.errors?.applicationPermissions?.[0]
          || 'Korisnika nije moguće stvoriti.',
      )
    }

    const createdUser = await response.json() as LocalUser
    setUsers((currentUsers) =>
      [...currentUsers, createdUser].sort((first, second) =>
        first.displayName.localeCompare(second.displayName, 'hr')),
    )
  }

  const saveUserPermissions = async (userId: string, permissions: UserPermissionUpdate) => {
    const response = await apiFetch(`/api/admin/users/${userId}/permissions`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(permissions),
    })
    if (!response.ok) {
      const problem = await response.json()
      throw new Error(
        problem.message
          || problem.errors?.applicationPermissions?.[0]
          || problem.title
          || 'Ovlasti nije moguće spremiti.',
      )
    }

    const updatedUser = await response.json() as LocalUser
    setUsers((currentUsers) =>
      currentUsers.map((user) => user.id === updatedUser.id ? updatedUser : user),
    )
  }

  const formatApplicationAccess = (user: LocalUser) => {
    if (user.isAdministrator) return 'Sve aplikacije'
    const titles = applicationAccessOptions
      .filter((option) => user.applicationPermissions.includes(option.key))
      .map((option) => option.title)
    return titles.length ? titles.join(', ') : 'Nema dodijeljenih aplikacija'
  }

  return (
    <>
      <Box className="page-heading">
        <Box>
          <Typography className="eyebrow">GSV GRADIX · ADMINISTRACIJA</Typography>
          <Typography component="h1">Korisnici</Typography>
        </Box>
        <Button
          className="primary-action"
          startIcon={<AddRounded />}
          onClick={() => setCreateDialogOpen(true)}
        >
          Dodaj korisnika
        </Button>
      </Box>

      <Card className="users-summary" elevation={0}>
        <Box className="users-summary-icon"><PeopleAltOutlined /></Box>
        <Box>
          <Typography className="users-summary-count">{users.length}</Typography>
          <Typography className="users-summary-label">Korisničkih računa</Typography>
        </Box>
        <Typography className="users-summary-help">
          Pristup DMS-u i ostalim aplikacijama dodjeljuje se zasebno. Za unos i izmjene URA računa potrebna je dodatna ovlast.
        </Typography>
      </Card>

      {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
      <Card className="users-table-card" elevation={0}>
        <Box className="users-table-heading">
          <Box>
            <Typography className="card-title">Korisnički računi</Typography>
            <Typography className="card-subtitle">Uloge, statusi i pristup aplikacijama</Typography>
          </Box>
          <Chip label={`${users.filter((user) => user.isActive).length} aktivnih`} size="small" />
        </Box>
        {loading ? (
          <Box className="users-loading"><CircularProgress size={26} /></Box>
        ) : (
          <TableContainer>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell>Korisnik</TableCell>
                  <TableCell>Uloga</TableCell>
                  <TableCell>Pristup aplikacijama</TableCell>
                  <TableCell>DMS</TableCell>
                  <TableCell>Status</TableCell>
                  <TableCell align="right">Akcija</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {users.map((user) => (
                  <TableRow key={user.id} hover>
                    <TableCell>
                      <Stack>
                        <Typography className="users-name">{user.displayName}</Typography>
                        <Typography className="users-username">{user.userName}</Typography>
                      </Stack>
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={user.isAdministrator ? 'Administrator' : 'Korisnik'}
                        color={user.isAdministrator ? 'primary' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell className="users-access-summary">{formatApplicationAccess(user)}</TableCell>
                    <TableCell>
                      {!user.isAdministrator && !user.applicationPermissions.includes('dms')
                        ? 'Nema pristupa'
                        : user.hasUraPermission
                          ? 'Pregled + unos/izmjene'
                          : 'Pregled'}
                    </TableCell>
                    <TableCell>
                      <Chip
                        label={user.isActive ? 'Aktivan' : 'Neaktivan'}
                        color={user.isActive ? 'success' : 'default'}
                        size="small"
                      />
                    </TableCell>
                    <TableCell align="right">
                      <Button
                        size="small"
                        startIcon={<EditOutlined />}
                        onClick={() => setEditingUser(user)}
                      >
                        Uredi
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {!users.length && (
                  <TableRow>
                    <TableCell colSpan={6}>
                      <Typography className="users-empty">Nema korisničkih računa za prikaz.</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>
        )}
      </Card>

      <CreateUserDialog
        open={createDialogOpen}
        onClose={() => setCreateDialogOpen(false)}
        onCreate={createUser}
      />
      {editingUser && (
        <EditUserPermissionsDialog
          key={editingUser.id}
          user={editingUser}
          currentUserId={currentUserId}
          onClose={() => setEditingUser(null)}
          onSave={saveUserPermissions}
        />
      )}
    </>
  )
}
