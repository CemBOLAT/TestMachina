import { useState } from 'react';
import {
  AppBar, Toolbar, Box, Container, Paper, Stack, Typography, TextField, Grid,
  Button, IconButton, MenuItem, Divider, Alert, Chip
} from '@mui/material';
import Grow from '@mui/material/Grow';
import Collapse from '@mui/material/Collapse';
import Zoom from '@mui/material/Zoom';
import Fade from '@mui/material/Fade';

import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PhotoCamera from '@mui/icons-material/PhotoCamera';
import CloseIcon from '@mui/icons-material/Close';
import AddCircleOutline from '@mui/icons-material/AddCircleOutline';
import CheckCircle from '@mui/icons-material/CheckCircle';
import ContentCopy from '@mui/icons-material/ContentCopy';
import ArrowBackIosNew from '@mui/icons-material/ArrowBackIosNew';
import Logout from '@mui/icons-material/Logout';
import { useNavigate } from 'react-router-dom';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';
import { db } from '../firebase'; // Import app for analytics if needed
import { addDoc, collection, serverTimestamp } from 'firebase/firestore'; // ADD


const abc = ['A', 'B', 'C', 'D'];

// Image constraints
const IMG_MAX_FILE_BYTES = 5 * 1024 * 1024; // 5MB (input dosyası limiti)
const IMG_MAX_DIM = 64; // 64x64 grayscale

function array2DtoBase64(rows) {
  const flat = rows.flat();
  const uint8 = new Uint8Array(flat);
  let binary = '';
  for (let i = 0; i < uint8.length; i++) {
    binary += String.fromCharCode(uint8[i]);
  }
  return btoa(binary); // Base64 string
}

function base64To2DArray(str, w, h) {
  const binary = atob(str);
  const arr = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    arr[i] = binary.charCodeAt(i);
  }
  const rows = [];
  for (let y = 0; y < h; y++) {
    rows.push(Array.from(arr.slice(y * w, (y + 1) * w)));
  }
  return rows;
}

async function imageFileTo2DArray(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        // Canvas ve boyutlar (oran korunarak IMG_MAX_DIM içine sığdır)
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const maxSide = Math.max(img.width, img.height);
        const scale = Math.min(1, IMG_MAX_DIM / (maxSide || 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        canvas.width = w;
        canvas.height = h;

        // Beyaz arka plan üzerine resmi çiz (şeffaflık siyaha dönmesin)
        ctx.clearRect(0, 0, w, h);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // Piksel verilerini al
        const imageData = ctx.getImageData(0, 0, w, h).data;

        // Grayscale 2D array oluştur
        const rows = [];
        for (let y = 0; y < h; y++) {
          const row = [];
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const r = imageData[idx];
            const g = imageData[idx + 1];
            const b = imageData[idx + 2];
            const gray = Math.round(0.299 * r + 0.587 * g + 0.114 * b);
            row.push(gray);
          }
          rows.push(row);
        }

        resolve({ w, h, data: rows });
      };

      img.onerror = () => reject(new Error('Görsel yüklenemedi.'));
      img.src = e.target.result;
    };

    reader.onerror = () => reject(new Error('Dosya okunamadı.'));
    reader.readAsDataURL(file);
  });
}


function newQuestion() {
  return {
    id: `${Date.now()}_${Math.random().toString(36).slice(2)}`,
    imageFile: null,
    imagePreview: '',
  imageError: '',
  image2dData: null,
    text: '',
    choiceCount: 4,
  choices: ['', '', '', ''],
  correctIndex: -1,
  };
}

function generateCode(len = 8) {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < len; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

const toLocalInputValue = (d) => {
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

export default function CreateTest() {
  const navigate = useNavigate();
  const [title, setTitle] = useState('');
  const [desc, setDesc] = useState('');
  const now = new Date();
  const startDefault = new Date(now.getTime() + 5 * 60 * 1000);
  const endDefault = new Date(now.getTime() + 60 * 60 * 1000);
  const [startAt, setStartAt] = useState(toLocalInputValue(startDefault));
  const [endAt, setEndAt] = useState(toLocalInputValue(endDefault));
  const [questions, setQuestions] = useState([newQuestion()]);
  const [resultUrl, setResultUrl] = useState('');
  const [validationError, setValidationError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleAddQuestion = () => setQuestions((qs) => [...qs, newQuestion()]);
  const handleRemoveQuestion = (id) =>
    setQuestions((qs) => qs.filter((q) => q.id !== id));

  const updateQuestion = (id, updater) =>
    setQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...updater } : q)));

  const handleChoiceCount = (id, count) => {
    setQuestions((qs) =>
      qs.map((q) => {
        if (q.id !== id) return q;
        const c = Math.max(2, Math.min(4, Number(count)));
        const next = q.choices.slice(0, c);
        while (next.length < c) next.push('');
  const nextCorrect = q.correctIndex >= 0 && q.correctIndex < c ? q.correctIndex : -1;
  return { ...q, choiceCount: c, choices: next, correctIndex: nextCorrect };
      })
    );
  };

  const handleChoiceChange = (id, idx, value) => {
    setQuestions((qs) =>
      qs.map((q) => {
        if (q.id !== id) return q;
        const next = q.choices.slice();
        next[idx] = value;
        return { ...q, choices: next };
      })
    );
  };

  const handleImage = async (id, file) => {
    if (!file) {
      updateQuestion(id, { imageFile: null, imagePreview: '', imageError: '', image2dData: null });
      return;
    }
    if (file.size > IMG_MAX_FILE_BYTES) {
      updateQuestion(id, { imageFile: null, imagePreview: '', imageError: 'Görsel çok büyük. Lütfen 5MB altında bir dosya seçin.', image2dData: null });
      return;
    }
    const preview = URL.createObjectURL(file);
    updateQuestion(id, { imageFile: file, imagePreview: preview, imageError: '', image2dData: null });
    try {
      const img2d = await imageFileTo2DArray(file);
      updateQuestion(id, { image2dData: img2d, imageError: '' });
    } catch (e) {
      updateQuestion(id, { image2dData: null, imageError: 'Görsel işlenemedi. Lütfen PNG/JPEG/WebP ve 5MB altında deneyin.' });
    }
  };

  const finishTest = async () => { // CHANGED: async
    setSubmitted(true);
    const trim = (s) => (s || '').trim();

    if (questions.length === 0) {
      setValidationError('En az bir soru ekleyin.');
      return;
    }

    if (!trim(title)) {
      setValidationError('Lütfen test başlığını girin.');
      return;
    }
    if (!trim(desc)) {
      setValidationError('Lütfen test açıklamasını girin.');
      return;
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!trim(q.text)) {
        setValidationError(`Soru ${i + 1} için metin zorunludur.`);
        return;
      }
      for (let c = 0; c < q.choiceCount; c++) {
        if (!trim(q.choices[c])) {
          setValidationError(`Soru ${i + 1} için Şık ${abc[c]} boş olamaz.`);
          return;
        }
      }
      if (q.correctIndex < 0) {
        setValidationError(`Soru ${i + 1} için doğru şık seçimi zorunludur.`);
        return;
      }
    }

    setValidationError('');

    const code = generateCode();
    // Görselleri dönüştür (2D array, boyut limiti)
    let processedQuestions = [];
    try {
      processedQuestions = await Promise.all(
        questions.map(async (q) => {
          if (q.imageError) {
            throw new Error('image-error');
          }
          let image2d = null;
          if (q.image2dData) {
            image2d = q.image2dData;
          } else if (q.imageFile) {
            image2d = await imageFileTo2DArray(q.imageFile);
          }
          return {
            text: trim(q.text),
            choices: q.choices.slice(0, q.choiceCount).map((c) => trim(c)),
            correctIndex: q.correctIndex,
            image2d,
          };
        })
      );
    } catch (e) {
      if (String(e?.message).includes('image-error')) {
        setValidationError('Bir görsel hatası var. Lütfen uyarıları düzeltin.');
      } else {
        setValidationError('Görsel işlenemedi. Boyut sınırını aşmış olabilir.');
      }
      return;
    }

    const payload = {
      title: trim(title),
      description: trim(desc),
      code,
      createdAt: serverTimestamp(),
      createdBy: auth.currentUser ? auth.currentUser.uid : null,
      startAt: startAt ? new Date(startAt) : null,
      endAt: endAt ? new Date(endAt) : null,
      questions: processedQuestions,
    };

    // Yaklaşık doküman boyutu kontrolü (Firestore limit ~1MB). JSON tahmini kullanıyoruz.
    try {
      const approxBytes = new TextEncoder().encode(JSON.stringify(payload)).length;
      const LIMIT = 900 * 1024; // güvenli pay ile 900KB
      if (approxBytes > LIMIT) {
        setValidationError('Test çok büyük görünüyor (yaklaşık boyut limiti aşıyor). Görsel boyutunu veya soru sayısını azaltın.');
        return;
      }
    } catch (_) {
      // ignore size estimation errors
    }

    try {
      const docRef = await addDoc(collection(db, 'tests'), payload);
      const url = `${window.location.origin}/t/${docRef.id}`;
      setResultUrl(url);
    } catch (err) {
      console.error('Firestore kaydetme hatası:', err);
      const code = err?.code || '';
      const msg = String(err?.message || '');
      if (/document too large|exceeds limit|maximum size/i.test(msg)) {
        setValidationError('Kayıt başarısız: Doküman boyutu Firestore limitini aştı. Görsel boyutunu/soru sayısını azaltın.');
      } else if (code === 'permission-denied') {
        setValidationError('Kayıt reddedildi: Firestore kuralları bu işlemi engelliyor. (permission-denied)');
      } else if (code === 'unauthenticated') {
        setValidationError('Oturum bulunamadı: Lütfen tekrar giriş yapın.');
      } else if (code === 'unavailable' || /network/i.test(msg)) {
        setValidationError('Ağ bağlantı hatası: İnternetinizi kontrol edip tekrar deneyin.');
      } else {
        setValidationError('Kayıt sırasında bir hata oluştu. Lütfen tekrar deneyin.');
      }
    }
  };

  const handleBack = () => navigate(-1);
  const handleSignOut = async () => {
    try {
      await signOut(auth);
      navigate('/admin-login', { replace: true });
    } catch (_) {
      // ignore
    }
  };

  return (
    <Box
      sx={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'flex-start',
        justifyContent: 'center',
        px: 2,
        py: 4,
        position: 'relative',
        background:
          'radial-gradient(1200px circle at -10% -10%, rgba(255,255,255,0.06), rgba(255,255,255,0) 40%), ' +
          'radial-gradient(800px circle at 110% 110%, rgba(255,255,255,0.08), rgba(255,255,255,0) 30%), ' +
          'linear-gradient(135deg, #0b1020 0%, #1e1b4b 45%, #3b0764 100%)',
        // animated gradient blobs
        '@keyframes floaty1': {
          '0%': { transform: 'translate3d(0,0,0) scale(1)' },
          '50%': { transform: 'translate3d(20px, -10px, 0) scale(1.05)' },
          '100%': { transform: 'translate3d(0,0,0) scale(1)' }
        },
        '@keyframes floaty2': {
          '0%': { transform: 'translate3d(0,0,0) scale(1)' },
          '50%': { transform: 'translate3d(-24px, 16px, 0) scale(0.97)' },
          '100%': { transform: 'translate3d(0,0,0) scale(1)' }
        }
      }}
    >
      {/* Decorative animated blobs */}
      <Box sx={{ position: 'absolute', inset: 0, overflow: 'hidden', pointerEvents: 'none' }}>
        <Box
          sx={{
            position: 'absolute',
            top: { xs: 40, md: 80 },
            left: { xs: -60, md: -40 },
            width: { xs: 180, md: 260 },
            height: { xs: 180, md: 260 },
            borderRadius: '50%',
            background: 'radial-gradient(closest-side, rgba(59,130,246,0.35), rgba(59,130,246,0) 70%)',
            filter: 'blur(12px)',
            animation: 'floaty1 10s ease-in-out infinite'
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            bottom: { xs: 20, md: 40 },
            right: { xs: -40, md: 0 },
            width: { xs: 160, md: 220 },
            height: { xs: 160, md: 220 },
            borderRadius: '50%',
            background: 'radial-gradient(closest-side, rgba(236,72,153,0.3), rgba(236,72,153,0) 70%)',
            filter: 'blur(10px)',
            animation: 'floaty2 12s ease-in-out infinite'
          }}
        />
      </Box>
      {/* Top-right navbar */}
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          background: 'linear-gradient(180deg, rgba(15,23,42,0.65), rgba(15,23,42,0.15))',
          backdropFilter: 'blur(10px)',
          borderBottom: '1px solid rgba(255,255,255,0.08)',
          boxShadow: 'none',
          pt: 1
        }}
      >
        <Toolbar>
          <Box sx={{ ml: 'auto', display: 'flex', gap: 1 }}>
            <Button
              onClick={handleBack}
              startIcon={<ArrowBackIosNew />}
              variant="outlined"
              size="small"
              sx={{
                color: 'common.white',
                borderColor: 'rgba(255,255,255,0.5)',
                transition: 'all .2s ease',
                '&:hover': { borderColor: 'rgba(255,255,255,0.75)', backgroundColor: 'rgba(255,255,255,0.08)', transform: 'translateY(-1px)' },
              }}
            >
              Geri Gel
            </Button>
            <Button
              onClick={handleSignOut}
              startIcon={<Logout />}
              variant="outlined"
              size="small"
              sx={{
                color: 'common.white',
                borderColor: 'rgba(255,255,255,0.5)',
                transition: 'all .2s ease',
                '&:hover': { borderColor: 'rgba(255,255,255,0.75)', backgroundColor: 'rgba(255,255,255,0.08)', transform: 'translateY(-1px)' },
              }}
            >
              Çıkış Yap
            </Button>
          </Box>
        </Toolbar>
      </AppBar>

      <Container maxWidth="md" sx={{ mt: { xs: 8, md: 10 }, mb: 4 }}>
        <Grow in appear timeout={500}>
          <Paper
            elevation={0}
            sx={{
              p: { xs: 2.5, md: 3 },
              borderRadius: 3,
              background: 'rgba(255,255,255,0.06)',
              border: '1px solid rgba(255,255,255,0.12)',
              boxShadow: '0 24px 60px rgba(0,0,0,0.28)',
              color: 'common.white',
              backdropFilter: 'blur(10px)',
              // Inputs & labels on dark surface
              '& .MuiInputLabel-root': { color: 'rgba(255,255,255,0.9)' },
              '& .MuiFormLabel-root.Mui-focused': { color: '#fff' },
              '& .MuiOutlinedInput-root': {
                color: '#fff',
                backgroundColor: 'rgba(255,255,255,0.03)',
                '& fieldset': { borderColor: 'rgba(255,255,255,0.25)' },
                '&:hover fieldset': { borderColor: 'rgba(255,255,255,0.45)' },
                '&.Mui-focused fieldset': { borderColor: 'rgba(255,255,255,0.65)' }
              },
              '& .MuiSvgIcon-root': { color: '#fff' },
              '& .MuiDivider-root': { borderColor: 'rgba(255,255,255,0.12)' },
              '& .MuiTypography-root': { color: '#fff' },
              '& .MuiFormHelperText-root:not(.Mui-error)': { color: 'rgba(255,255,255,0.85)' },
              '& input::placeholder': { color: 'rgba(255,255,255,0.6)' },
              // Make datetime picker indicator white
              '& input[type="datetime-local"]::-webkit-calendar-picker-indicator': {
                filter: 'invert(1)',
                opacity: 0.9
              }
            }}
          >
          <Stack spacing={3}>
            <Typography variant="h4" sx={{ fontWeight: 900, letterSpacing: 0.2, color: '#fff' }}>
              Test Oluştur
            </Typography>
            <Typography variant="body2" sx={{ opacity: 0.9, color: '#fff' }}>
              Aşağıdan test detaylarını ve soruları düzenleyin.
            </Typography>

            <TextField
              label="Test Başlığı"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              fullWidth
              required
              error={submitted && !title.trim()}
              helperText={submitted && !title.trim() ? 'Zorunlu' : ''}
            />

            <Grid container spacing={2} alignItems="stretch">
              <Grid item xs={12} md={6}>
                <TextField
                  label="Test Açıklaması"
                  value={desc}
                  onChange={(e) => setDesc(e.target.value)}
                  fullWidth
                  multiline
                  minRows={3}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                  required
                  error={submitted && !desc.trim()}
                  helperText={submitted && !desc.trim() ? 'Zorunlu' : ''}
                />
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField
                  label="Başlangıç"
                  type="datetime-local"
                  value={startAt}
                  onChange={(e) => setStartAt(e.target.value)}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              </Grid>
              <Grid item xs={12} md={3}>
                <TextField
                  label="Bitiş"
                  type="datetime-local"
                  value={endAt}
                  onChange={(e) => setEndAt(e.target.value)}
                  fullWidth
                  InputLabelProps={{ shrink: true }}
                  sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                />
              </Grid>
            </Grid>

            <Divider />

      <Stack spacing={2}>
              <Stack direction="row" alignItems="center" justifyContent="space-between">
                <Typography variant="h6" sx={{ fontWeight: 800 }}>Sorular</Typography>
                <Chip
                  label={`Toplam Soru: ${questions.length}`}
                  sx={{
                    bgcolor: 'rgba(99,102,241,0.25)',
                    color: '#fff',
        border: '1px solid rgba(99,102,241,0.35)',
                    fontWeight: 700
                  }}
                />
              </Stack>
              {validationError && (
                <Alert variant="filled" severity="error" sx={{ borderRadius: 2 }}>{validationError}</Alert>
              )}
              <Divider sx={{ opacity: 0.2 }} />
              <Stack spacing={3}>
              {questions.map((q, qi) => (
                <Collapse key={q.id} in appear timeout={300 + qi * 80}>
                  <Paper
                    variant="outlined"
                    sx={{
                      p: 2,
                      borderRadius: 2,
                      borderColor: 'rgba(255,255,255,0.15)',
                      background: 'rgba(255,255,255,0.04)',
                      transition: 'transform .18s ease, box-shadow .18s ease',
                      '&:hover': {
                        transform: 'translateY(-2px)',
                        boxShadow: '0 12px 28px rgba(2,6,23,0.25)'
                      }
                    }}
                  >
                  <Stack spacing={2}>
                    <Stack direction="row" justifyContent="space-between" alignItems="center">
                      <Typography variant="subtitle1" sx={{ fontWeight: 800, color: '#fff' }}>
                        Soru {qi + 1}
                      </Typography>
                      <IconButton color="error" onClick={() => handleRemoveQuestion(q.id)} aria-label="Soru sil">
                        <DeleteOutlineIcon />
                      </IconButton>
                    </Stack>

                    {/* Görsel yükleme */}
                    <Stack direction="row" spacing={2} alignItems="center" flexWrap="wrap">
            <Button
                        component="label"
                        variant="outlined"
                        startIcon={<PhotoCamera />}
                        sx={{
                          borderRadius: 2,
              color: 'white',
              borderColor: 'rgba(0,0,0,0.2)',
              '&:hover': { borderColor: 'rgba(0,0,0,0.35)', backgroundColor: 'rgba(0,0,0,0.03)', color: 'wheat' }
                        }}
                      >
                        Görsel Ekle (opsiyonel)
                        <input
                          color='wheat'
                          hidden
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleImage(q.id, e.target.files?.[0])}
                        />
                      </Button>
                      {q.imageError && (
                        <Typography variant="caption" color="#ffb4b4">{q.imageError}</Typography>
                      )}
                      {q.imagePreview && (
                        <Fade in appear timeout={300}>
                          <Stack direction="row" spacing={1} alignItems="center">
                            <Box
                              component="img"
                              src={q.imagePreview}
                              alt="Önizleme"
                              sx={{ width: 120, height: 72, objectFit: 'cover', borderRadius: 2, border: '1px solid rgba(0,0,0,0.08)', boxShadow: '0 10px 22px rgba(0,0,0,0.25)' }}
                            />
                            <IconButton size="small" onClick={() => handleImage(q.id, null)} aria-label="Görseli kaldır">
                              <CloseIcon fontSize="small" />
                            </IconButton>
                          </Stack>
                        </Fade>
                      )}
                    </Stack>

                    {/* Soru metni */}
                    <TextField
                      label="Soru"
                      value={q.text}
                      onChange={(e) => updateQuestion(q.id, { text: e.target.value })}
                      fullWidth
                      multiline
                      sx={{ '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                      required
                      error={submitted && !q.text.trim()}
                      helperText={submitted && !q.text.trim() ? 'Zorunlu' : ''}
                    />

                    {/* Şık sayısı ve Doğru şık seçimleri (aynı satır) */}
                    <Stack direction="row" spacing={2} alignItems="flex-start" sx={{ flexWrap: 'nowrap', overflowX: 'auto' }}>
                      <TextField
                        select
                        label="Şık Sayısı"
                        value={q.choiceCount}
                        onChange={(e) => handleChoiceCount(q.id, e.target.value)}
                        sx={{ minWidth: 180, maxWidth: 220, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        SelectProps={{
                          MenuProps: {
                            PaperProps: {
                              sx: { bgcolor: 'rgba(15,23,42,0.9)', color: '#fff', backdropFilter: 'blur(8px)' }
                            }
                          }
                        }}
                      >
                        {[2, 3, 4].map((n) => (
                          <MenuItem key={n} value={n}>{n}</MenuItem>
                        ))}
                      </TextField>

                      {/* Doğru şık seçimi */}
                      <TextField
                        select
                        label="Doğru Şık"
                        value={q.correctIndex >= 0 ? q.correctIndex : ''}
                        onChange={(e) => updateQuestion(q.id, { correctIndex: e.target.value === '' ? -1 : parseInt(e.target.value, 10) })}
                        sx={{ minWidth: 180, maxWidth: 220, '& .MuiOutlinedInput-root': { borderRadius: 2 } }}
                        required
                        error={submitted && q.correctIndex < 0}
                        helperText={submitted && q.correctIndex < 0 ? 'Zorunlu' : 'Doğru şık seçiniz'}
                        SelectProps={{
                          MenuProps: {
                            PaperProps: {
                              sx: { bgcolor: 'rgba(15,23,42,0.9)', color: '#fff', backdropFilter: 'blur(8px)' }
                            }
                          }
                        }}
                      >
                        <MenuItem value="">Seçilmedi</MenuItem>
                        {Array.from({ length: q.choiceCount }).map((_, i) => (
                          <MenuItem key={i} value={i}>{`Şık ${abc[i]}`}</MenuItem>
                        ))}
                      </TextField>
                    </Stack>

                    {/* Şık alanları */}
                    <Grid container spacing={2}>
                      {q.choices.map((c, idx) => (
                        <Grid item xs={12} md={6} key={idx}>
                          <TextField
                            label={`Şık ${abc[idx]}`}
                            value={c}
                            onChange={(e) => handleChoiceChange(q.id, idx, e.target.value)}
                            fullWidth
                            sx={{
                              '& .MuiOutlinedInput-root': { borderRadius: 2 },
                              backgroundColor: idx === q.correctIndex ? 'rgba(99,102,241,0.15)' : 'transparent',
                              '& .MuiOutlinedInput-notchedOutline': {
                                borderColor: idx === q.correctIndex ? 'rgba(99,102,241,0.6)' : undefined
                              },
                              '&:hover .MuiOutlinedInput-notchedOutline': {
                                borderColor: idx === q.correctIndex ? 'rgba(99,102,241,0.8)' : undefined
                              }
                            }}
                            required={idx < q.choiceCount}
                            error={submitted && idx < q.choiceCount && !c.trim()}
                            helperText={submitted && idx < q.choiceCount && !c.trim() ? 'Zorunlu' : ''}
                          />
                        </Grid>
                      ))}
                    </Grid>
                  </Stack>
                  </Paper>
                </Collapse>
              ))}
              </Stack>
              {/* Sticky action bar */}
        <Box
                sx={{
                  position: 'sticky',
                  bottom: 0,
                  pt: 1,
                  zIndex: 1,
                  background: 'linear-gradient(180deg, rgba(255,255,255,0), rgba(255,255,255,0.06) 40%)',
                  borderTop: '1px solid rgba(255,255,255,0.12)',
          backdropFilter: 'blur(6px)'
                }}
              >
                <Stack direction={{ xs: 'column', sm: 'row' }} spacing={2} justifyContent="flex-end">
                  <Button
                    onClick={handleAddQuestion}
                    startIcon={<AddCircleOutline />}
                    sx={{
                      px: { xs: 3.5, sm: 4 },
                      py: { xs: 1.5, sm: 1.75 },
                      borderRadius: 3,
                      textTransform: 'none',
                      fontWeight: 800,
                      color: 'common.white',
                      background: 'linear-gradient(135deg, #22d3ee 0%, #0ea5e9 60%, #6366f1 100%)',
                      boxShadow: '0 10px 28px rgba(14,165,233,0.45)',
                      transition: 'transform .18s ease, box-shadow .18s ease',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #1ec7e1 0%, #0284c7 60%, #575ce8 100%)',
                        boxShadow: '0 14px 34px rgba(14,165,233,0.55)',
                        transform: 'translateY(-2px)'
                      }
                    }}
                  >
                    Soru Ekle
                  </Button>
                  <Button
                    onClick={finishTest}
                    startIcon={<CheckCircle />}
                    sx={{
                      px: { xs: 3.5, sm: 4 },
                      py: { xs: 1.5, sm: 1.75 },
                      borderRadius: 3,
                      textTransform: 'none',
                      fontWeight: 800,
                      color: 'common.white',
                      background: 'linear-gradient(135deg, #34d399 0%, #10b981 50%, #059669 100%)',
                      boxShadow: '0 10px 28px rgba(16,185,129,0.45)',
                      transition: 'transform .18s ease, box-shadow .18s ease',
                      '&:hover': {
                        background: 'linear-gradient(135deg, #2ec18c 0%, #0ea371 50%, #047857 100%)',
                        boxShadow: '0 14px 34px rgba(16,185,129,0.55)',
                        transform: 'translateY(-2px)'
                      }
                    }}
                    disabled={questions.length === 0}
                  >
                    Testi Bitir
                  </Button>
                </Stack>
              </Box>
            </Stack>
            {resultUrl && (
              <Zoom in appear>
                <Alert
                  variant="filled"
                  severity="success"
                  action={
                    <Button color="inherit" size="small" startIcon={<ContentCopy />} onClick={() => navigator.clipboard.writeText(resultUrl)}>
                      Kopyala
                    </Button>
                  }
                  sx={{ borderRadius: 2 }}
                >
                  Test oluşturuldu (örnek). Link: <a href={resultUrl} target="_blank" rel="noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>{resultUrl}</a>
                </Alert>
              </Zoom>
            )}
          </Stack>
          </Paper>
        </Grow>
      </Container>
    </Box>
  );
}