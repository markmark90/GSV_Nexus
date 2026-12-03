import { useState } from 'react'
import type { FormEvent } from 'react'
import { Box, Button, Card, Stack, TextField, Typography } from '@mui/material'
import graditeljLogo from '../assets/graditelj_logo_novo.png'
import { apiFetch } from '../api/apiClient'
import type { LocalUser } from '../types/auth'

type LoginPageProps = {
  authLoading: boolean
  authSetupNeeded: boolean
  authError: string
  onAuthenticated: (user: LocalUser) => void
}

export default function LoginPage({
  authLoading,
  authSetupNeeded,
  authError,
  onAuthenticated,
}: LoginPageProps) {
  const [userName, setUserName] = useState('')
  const [password, setPassword] = useState('')
  const [loginError, setLoginError] = useState('')

  const login = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setLoginError('')

    try {
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName, password }),
      })
      if (!response.ok) {
        setLoginError(response.status === 401
          ? 'Korisničko ime ili lozinka nisu ispravni.'
          : 'Prijava nije uspjela.')
        return
      }

      const user = await response.json() as LocalUser
      setPassword('')
      onAuthenticated(user)
    } catch {
      setLoginError('API nije dostupan. Provjerite je li poslužitelj pokrenut.')
    }
  }

  return (
    <Box className="app-shell" sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center', p: 2 }}>
      <Card elevation={0} sx={{ width: 'min(100%, 440px)', p: 4 }}>
        <Stack component="form" onSubmit={login} spacing={2}>
          <Box sx={{ textAlign: 'center' }}>
            <Box className="brand-mark" sx={{ mx: 'auto', mb: 2 }}>
              <img src={graditeljLogo} alt="GSV" />
            </Box>
            <Typography variant="h5">Prijava u GSV GRADIX</Typography>
            <Typography color="text.secondary">Prijavite se svojim lokalnim korisničkim računom.</Typography>
          </Box>
          {authLoading ? (
            <Typography role="status" sx={{ textAlign: 'center' }}>Provjera prijave...</Typography>
          ) : authSetupNeeded ? (
            <Typography role="alert" color="error">
              Sustav nema inicijalizirane račune. Obratite se administratoru sustava.
            </Typography>
          ) : (
            <>
              <TextField
                label="Korisničko ime"
                autoComplete="username"
                value={userName}
                onChange={(event) => setUserName(event.target.value)}
                required
                autoFocus
              />
              <TextField
                label="Lozinka"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
              {(loginError || authError) && (
                <Typography role="alert" color="error">{loginError || authError}</Typography>
              )}
              <Button type="submit" className="primary-action" variant="contained">Prijava</Button>
            </>
          )}
        </Stack>
      </Card>
    </Box>
  )
}
