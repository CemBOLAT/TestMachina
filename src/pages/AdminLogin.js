import { useEffect, useRef, useState } from 'react';
import { Box, Container, Paper, TextField, Button, Stack, Typography, Alert } from '@mui/material';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { auth } from '../firebase';
import { useNavigate } from 'react-router-dom';

const toFriendlyError = (code) => {
  switch (code) {
    case 'auth/invalid-email':
      return 'Geçersiz e‑posta adresi.';
    case 'auth/user-disabled':
      return 'Bu hesap devre dışı bırakılmış.';
    case 'auth/user-not-found':
      return 'E‑posta kayıtlı değil.';
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'E‑posta veya şifre hatalı.';
    case 'auth/too-many-requests':
      return 'Çok fazla başarısız deneme. Lütfen biraz sonra tekrar deneyin.';
    case 'auth/network-request-failed':
      return 'Ağ bağlantısı yok gibi görünüyor. İnternetinizi kontrol edin.';
    case 'auth/operation-not-allowed':
      return 'E‑posta/Şifre ile giriş bu projede kapalı.';
    default:
      return 'Giriş başarısız. Lütfen bilgilerinizi kontrol edip tekrar deneyin.';
  }
};

export default function AdminLogin() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const timerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const onSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess(false);
    setSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      setSuccess(true);
      timerRef.current = setTimeout(() => {
        navigate('/admin-panel', { replace: true });
      }, 1500);
    } catch (err) {
      setError(toFriendlyError(err?.code));
    } finally {
      setSubmitting(false);
    }
  };

  const disabled = submitting || success;

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        px: 2,
        background:
          'radial-gradient(1200px circle at -10% -10%, rgba(255,255,255,0.08), rgba(255,255,255,0) 40%), ' +
          'radial-gradient(800px circle at 110% 110%, rgba(255,255,255,0.10), rgba(255,255,255,0) 30%), ' +
          'linear-gradient(135deg, #0f172a 0%, #312e81 50%, #6d28d9 100%)',
      }}
    >
      <Container maxWidth="xs">
        <Paper elevation={12} sx={{ p: 3, borderRadius: 3 }}>
          <Typography variant="h5" sx={{ fontWeight: 700, mb: 2, textAlign: 'center' }}>
            Yönetici Girişi
          </Typography>

          {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
          {success && <Alert severity="success" sx={{ mb: 2 }}>Giriş yapılıyor…</Alert>}

          <form onSubmit={onSubmit}>
            <Stack spacing={2}>
              <TextField
                label="E‑posta"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="username"
                fullWidth
                disabled={disabled}
              />
              <TextField
                label="Şifre"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="current-password"
                fullWidth
                disabled={disabled}
              />
              <Button variant="contained" type="submit" disabled={disabled} size="large">
                {submitting ? 'Giriş yapılıyor…' : success ? 'Başarılı' : 'Giriş Yap'}
              </Button>
            </Stack>
          </form>
        </Paper>
      </Container>
    </Box>
  );
}