import { useEffect, useMemo, useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { doc, getDoc, Timestamp, addDoc, collection, serverTimestamp, runTransaction, setDoc } from 'firebase/firestore';
import { db } from '../firebase';
import {
  Box, Container, Paper, Stack, Typography, Alert, Button, CircularProgress, Divider, TextField, RadioGroup, FormControlLabel, Radio, LinearProgress
} from '@mui/material';

function toDate(val) {
  if (!val) return null;
  if (val instanceof Date) return val;
  if (val instanceof Timestamp) return val.toDate();
  if (typeof val?.toDate === 'function') return val.toDate();
  const d = new Date(val);
  return isNaN(d.getTime()) ? null : d;
}

export default function TestRunner() {
  const { testId } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [test, setTest] = useState(null);
  const [step, setStep] = useState('intro'); // intro | questions | result
  const [fullName, setFullName] = useState('');
  const [answers, setAnswers] = useState([]); // index per question
  const [current, setCurrent] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [score, setScore] = useState(null);
  const [submissionId, setSubmissionId] = useState(null);

  const normalizeName = (s) => (s || '')
    .trim()
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  const simpleHashHex = (s) => {
    let h = 5381;
    for (let i = 0; i < s.length; i++) h = ((h << 5) + h) + s.charCodeAt(i);
    const v = h >>> 0;
    return v.toString(16).padStart(8, '0');
  };

  const makeSubmissionId = (name, tId) => {
    const norm = normalizeName(name);
    return `${simpleHashHex(norm)}_${simpleHashHex(String(tId))}`;
  };

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const snap = await getDoc(doc(db, 'tests', testId));
        if (!active) return;
        if (!snap.exists()) {
          setError('Test bulunamadı.');
        } else {
          setTest({ id: snap.id, ...snap.data() });
        }
      } catch (e) {
        setError('Test yüklenirken bir hata oluştu.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [testId]);

  const now = new Date();
  const startAt = useMemo(() => toDate(test?.startAt), [test]);
  const endAt = useMemo(() => toDate(test?.endAt), [test]);

  const status = useMemo(() => {
    if (!test) return 'unknown';
    if (startAt && now < startAt) return 'not-started';
    if (endAt && now > endAt) return 'ended';
    return 'running';
  }, [test, startAt, endAt, now]);

  if (loading) {
    return (
      <Box sx={{ minHeight: '100vh', display: 'grid', placeItems: 'center' }}>
        <CircularProgress />
      </Box>
    );
  }

  if (error) {
    return (
      <Container maxWidth="sm" sx={{ py: 6 }}>
        <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>
        <Button variant="outlined" onClick={() => navigate('/')}>Ana sayfaya dön</Button>
      </Container>
    );
  }

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', px: 2, py: 4,
      background: 'linear-gradient(135deg, #0b1020 0%, #1e1b4b 45%, #3b0764 100%)' }}>
      <Container maxWidth="md">
        <Paper sx={{ p: 3, borderRadius: 3 }}>
          <Stack spacing={2}>
            <Typography variant="h5" fontWeight={800}>{test.title}</Typography>
            <Typography variant="body2" color="text.secondary">{test.description}</Typography>

            {status === 'not-started' && (
              <Alert severity="info">Bu test henüz başlamadı. Başlangıç: {startAt?.toLocaleString?.() || '-'}</Alert>
            )}
            {status === 'ended' && (
              <Alert severity="warning">Bu testin süresi dolmuş. Bitiş: {endAt?.toLocaleString?.() || '-'}</Alert>
            )}
            {status === 'running' && step === 'intro' && (
              <>
                <Alert severity="success">Test aktif.</Alert>
                <Divider />
                <Typography variant="subtitle1" fontWeight={700}>Lütfen isim ve soyisminizi girin</Typography>
                <TextField
                  label="İsim Soyisim"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  fullWidth
                  required
                />
                <Stack direction="row" justifyContent="flex-end">
                  <Button
                    variant="contained"
                    onClick={async () => {
                      const name = (fullName || '').trim();
                      if (!name || !name.includes(' ')) return;
                      // Pre-check duplicate by deterministic id
                      try {
                        const id = makeSubmissionId(name, testId);
                        const ref = doc(db, 'tests', testId, 'submissions', id);
                        const snap = await getDoc(ref);
                        if (snap.exists()) {
                          setError('Bu kişi bu testi daha önce tamamlamış.');
                          return;
                        }
                        const total = Array.isArray(test?.questions) ? test.questions.length : 0;
                        setAnswers(Array.from({ length: total }, () => -1));
                        setCurrent(0);
                        setSubmissionId(id);
                        setStep('questions');
                      } catch (e) {
                        setError('Ön kontrol sırasında hata oluştu. Lütfen tekrar deneyin.');
                      }
                    }}
                    disabled={!fullName.trim() || !fullName.trim().includes(' ')}
                  >
                    Teste Başla
                  </Button>
                </Stack>
              </>
            )}

            {status === 'running' && step === 'questions' && Array.isArray(test?.questions) && test.questions.length > 0 && (
              <>
                <Divider />
                <Stack direction="row" alignItems="center" spacing={2}>
                  <Typography variant="subtitle2" color="text.secondary">Soru {current + 1} / {test.questions.length}</Typography>
                  <Box sx={{ flex: 1 }}>
                    <LinearProgress variant="determinate" value={((current) / test.questions.length) * 100} />
                  </Box>
                </Stack>
                <Typography variant="h6" fontWeight={700}>{test.questions[current].text}</Typography>
                {test.questions[current].image2d && (
                  <Box sx={{ my: 2, display: 'flex', justifyContent: 'center' }}>
                    <Canvas2DPreview image2d={test.questions[current].image2d} />
                  </Box>
                )}
                <RadioGroup
                  value={answers[current]}
                  onChange={(e) => {
                    const idx = parseInt(e.target.value, 10);
                    setAnswers((prev) => prev.map((v, i) => (i === current ? idx : v)));
                  }}
                >
                  {test.questions[current].choices.map((c, idx) => (
                    <FormControlLabel key={idx} value={idx} control={<Radio />} label={c} />
                  ))}
                </RadioGroup>
                <Stack direction="row" justifyContent="space-between">
                  <Button disabled={current === 0} onClick={() => setCurrent((v) => Math.max(0, v - 1))}>Geri</Button>
                  {current < test.questions.length - 1 ? (
                    <Button
                      variant="contained"
                      onClick={() => setCurrent((v) => Math.min(test.questions.length - 1, v + 1))}
                      disabled={answers[current] === -1}
                    >
                      İleri
                    </Button>
                  ) : (
                    <Button
                      variant="contained"
                      color="success"
                      disabled={answers[current] === -1 || submitting}
                      onClick={async () => {
                        if (answers.some((a) => a === -1)) return;
                        try {
                          setSubmitting(true);
                          const total = test.questions.length;
                          const correct = test.questions.reduce((acc, q, i) => acc + (q.correctIndex === answers[i] ? 1 : 0), 0);
                          const id = submissionId || makeSubmissionId(fullName, testId);
                          await runTransaction(db, async (txn) => {
                            const ref = doc(db, 'tests', testId, 'submissions', id);
                            const snap = await txn.get(ref);
                            if (snap.exists()) {
                              throw new Error('duplicate');
                            }
                            txn.set(ref, {
                              fullName: fullName.trim(),
                              fullNameNorm: normalizeName(fullName),
                              createdAt: serverTimestamp(),
                              answers,
                              score: correct,
                              total
                            });
                          });
                          setScore({ correct, total });
                          setStep('result');
                        } catch (e) {
                          if (String(e?.message).includes('duplicate')) {
                            setError('Bu kişi zaten gönderim yapmış.');
                          } else {
                            setError('Cevaplar gönderilirken hata oluştu.');
                          }
                        } finally {
                          setSubmitting(false);
                        }
                      }}
                    >
                      Bitir ve Gönder
                    </Button>
                  )}
                </Stack>
              </>
            )}

            {status === 'running' && step === 'result' && score && (
              <>
                <Divider />
                <Alert severity="success">Tebrikler {fullName.trim()}! Doğru sayınız: {score.correct} / {score.total}</Alert>
                <Stack direction="row" justifyContent="flex-end" spacing={1}>
                  <Button variant="outlined" onClick={() => navigate('/')}>Ana sayfa</Button>
                  <Button variant="contained" onClick={() => navigate(0)}>Yeniden yükle</Button>
                </Stack>
              </>
            )}
          </Stack>
        </Paper>
      </Container>
    </Box>
  );
}

function Canvas2DPreview({ image2d }) {
  const { w, h, data } = image2d || {};
  const canvasRef = useRef(null);
  useEffect(() => {
    if (!w || !h || !data || !canvasRef.current) return;
    const canvas = canvasRef.current;
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    const imgData = ctx.createImageData(w, h);
    // Contrast normalize to avoid very dark images
    let min = 255, max = 0;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = data[y][x] | 0;
        if (v < min) min = v; if (v > max) max = v;
      }
    }
    const range = Math.max(1, max - min);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = data[y][x] | 0;
        const n = Math.round(((v - min) / range) * 255);
        const idx = (y * w + x) * 4;
        imgData.data[idx] = n;
        imgData.data[idx + 1] = n;
        imgData.data[idx + 2] = n;
        imgData.data[idx + 3] = 255;
      }
    }
    ctx.putImageData(imgData, 0, 0);
  }, [w, h, data]);

  if (!w || !h || !data) return null;
  // scale up while centering
  const maxDisplay = 560; // px
  const scale = Math.min(maxDisplay / w, maxDisplay / h, 4);
  const displayW = Math.round(w * scale);
  const displayH = Math.round(h * scale);
  return (
    <Box sx={{
      p: 1,
      borderRadius: 2,
      bgcolor: '#fff',
      boxShadow: '0 6px 20px rgba(0,0,0,0.25)'
    }}>
      <canvas
        ref={canvasRef}
        width={w}
        height={h}
        style={{
          width: `${displayW}px`,
          height: `${displayH}px`,
          imageRendering: 'pixelated',
          display: 'block'
        }}
      />
    </Box>
  );
}
