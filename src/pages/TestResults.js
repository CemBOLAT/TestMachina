import { useEffect, useMemo, useState } from 'react';
import { Link as RouterLink, useNavigate } from 'react-router-dom';
import {
  Box, Container, Paper, Typography, Table, TableBody, TableCell, TableContainer, TableHead, TableRow,
  IconButton, Stack, Tooltip, Dialog, DialogTitle, DialogContent, DialogActions, Button, CircularProgress, Link,
  Chip, Pagination, TableSortLabel, Checkbox, Snackbar, Alert as MuiAlert, Backdrop
} from '@mui/material';
import DeleteIcon from '@mui/icons-material/DeleteOutline';
import OpenInNewIcon from '@mui/icons-material/OpenInNew';
import { collection, deleteDoc, doc, getDocs, query } from 'firebase/firestore';
import { db } from '../firebase';
import { signOut } from 'firebase/auth';
import { auth } from '../firebase';

async function getTestStats(testId) {
  const subsSnap = await getDocs(collection(db, 'tests', testId, 'submissions'));
  const total = subsSnap.size;
  if (total === 0) return { total, avg: 0 };
  let sum = 0;
  subsSnap.forEach((d) => { const s = d.data()?.score || 0; sum += s; });
  return { total, avg: sum / total };
}

export default function TestResults() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [confirm, setConfirm] = useState({ open: false, id: null, title: '' });
  const [deleting, setDeleting] = useState(false);
  const [page, setPage] = useState(1);
  const perPage = 10;
  const navigate = useNavigate();
  const [sortBy, setSortBy] = useState('title');
  const [sortDir, setSortDir] = useState('asc');

  // Yeni: çoklu seçim / toplu silme / geri bildirim state'leri
  const [selected, setSelected] = useState([]); // test id list
  const [multiConfirmOpen, setMultiConfirmOpen] = useState(false);
  const [multiDeleting, setMultiDeleting] = useState(false);
  const [snack, setSnack] = useState({ open: false, msg: '', severity: 'success' });

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const qSnap = await getDocs(query(collection(db, 'tests')));
        const base = qSnap.docs.map((d) => ({ id: d.id, ...d.data() }));
        // fetch stats per test
        const withStats = await Promise.all(base.map(async (t) => {
          const stats = await getTestStats(t.id);
          return { ...t, _stats: stats };
        }));
        if (active) setRows(withStats);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, []);

  const toTime = (v) => {
    if (!v) return undefined;
    if (typeof v === 'object' && typeof v.seconds === 'number') return v.seconds * 1000;
    const t = new Date(v).getTime();
    return Number.isFinite(t) ? t : undefined;
  };
  const sortedRows = useMemo(() => {
    const arr = [...rows];
    arr.sort((a, b) => {
      const getVal = (t) => {
        switch (sortBy) {
          case 'title': return (t.title || '').toLowerCase();
          case 'description': return (t.description || '').toLowerCase();
          case 'startAt': return toTime(t.startAt);
          case 'endAt': return toTime(t.endAt);
          case 'participants': return t._stats?.total ?? 0;
          case 'avg': return t._stats?.avg ?? 0;
          default: return (t.title || '').toLowerCase();
        }
      };
      const va = getVal(a); const vb = getVal(b);
      if (va == null && vb == null) return 0;
      if (va == null) return 1;
      if (vb == null) return -1;
      if (typeof va === 'string' && typeof vb === 'string') return sortDir === 'asc' ? va.localeCompare(vb) : vb.localeCompare(va);
      if (va < vb) return sortDir === 'asc' ? -1 : 1;
      if (va > vb) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
    return arr;
  }, [rows, sortBy, sortDir]);
  const pageCount = Math.max(1, Math.ceil(sortedRows.length / perPage));
  const pageRows = useMemo(() => sortedRows.slice((page - 1) * perPage, page * perPage), [sortedRows, page]);

  const makeSortHandler = (key) => () => {
    setPage(1);
    if (sortBy === key) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(key);
      setSortDir('asc');
    }
  };

  const toggleSelect = (id) => {
    setSelected((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };
  const isAllPageSelected = pageRows.length > 0 && pageRows.every(r => selected.includes(r.id));
  const isSomePageSelected = pageRows.some(r => selected.includes(r.id)) && !isAllPageSelected;
  const toggleSelectAllPage = () => {
    if (isAllPageSelected) {
      setSelected(prev => prev.filter(id => !pageRows.some(r => r.id === id)));
    } else {
      setSelected(prev => {
        const add = pageRows.filter(r => !prev.includes(r.id)).map(r => r.id);
        return [...prev, ...add];
      });
    }
  };

  // Toplu silme işlemi
  const handleBulkDelete = async () => {
    if (selected.length === 0) return;
    setMultiDeleting(true);
    try {
      // Firestore delete (paralel)
      await Promise.all(selected.map(id => deleteDoc(doc(db, 'tests', id))));
      setRows(r => r.filter(x => !selected.includes(x.id)));
      const removed = selected.length;
      setSelected([]);
      setSnack({ open: true, msg: `${removed} test silindi.`, severity: 'success' });
    } catch (e) {
      setSnack({ open: true, msg: 'Toplu silme sırasında hata oluştu.', severity: 'error' });
    } finally {
      setMultiDeleting(false);
      setMultiConfirmOpen(false);
    }
  };

  return (
    <Box sx={{ minHeight: '100vh', display: 'flex', alignItems: 'flex-start', justifyContent: 'center', px: 2, py: 4,
      background: 'linear-gradient(135deg, #0b1020 0%, #1e1b4b 45%, #3b0764 100%)' }}>
      <Container maxWidth="lg">
        <Paper sx={{ p: 2.5, borderRadius: 3 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
            <Typography variant="h6" fontWeight={800}>Test Sonuçları</Typography>
            <Stack direction="row" spacing={1} alignItems="center">
              {selected.length > 0 && (
                <Button
                  variant="contained"
                  color="error"
                  onClick={() => setMultiConfirmOpen(true)}
                  disabled={multiDeleting}
                >
                  Seçili Sil ({selected.length})
                </Button>
              )}
              {loading && <CircularProgress size={20} />}
              <Button variant="outlined" color="inherit" onClick={() => navigate('/admin-panel')}>Geri Gel</Button>
              <Button variant="contained" color="error" onClick={async () => { await signOut(auth); navigate('/admin-login'); }}>Çıkış Yap</Button>
            </Stack>
          </Stack>

          <TableContainer>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell padding="checkbox">
                    <Checkbox
                      indeterminate={isSomePageSelected}
                      checked={isAllPageSelected}
                      onChange={toggleSelectAllPage}
                      inputProps={{ 'aria-label': 'Sayfadaki tüm testleri seç' }}
                    />
                  </TableCell>
                  <TableCell>Giriş Linki</TableCell>
                  <TableCell sortDirection={sortBy==='title'?sortDir:false}>
                    <TableSortLabel active={sortBy==='title'} direction={sortBy==='title'?sortDir:'asc'} onClick={makeSortHandler('title')}>
                      Başlık
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='description'?sortDir:false}>
                    <TableSortLabel active={sortBy==='description'} direction={sortBy==='description'?sortDir:'asc'} onClick={makeSortHandler('description')}>
                      Açıklama
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='startAt'?sortDir:false}>
                    <TableSortLabel active={sortBy==='startAt'} direction={sortBy==='startAt'?sortDir:'asc'} onClick={makeSortHandler('startAt')}>
                      Başlangıç
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='endAt'?sortDir:false}>
                    <TableSortLabel active={sortBy==='endAt'} direction={sortBy==='endAt'?sortDir:'asc'} onClick={makeSortHandler('endAt')}>
                      Bitiş
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='participants'?sortDir:false}>
                    <TableSortLabel active={sortBy==='participants'} direction={sortBy==='participants'?sortDir:'asc'} onClick={makeSortHandler('participants')}>
                      Katılan
                    </TableSortLabel>
                  </TableCell>
                  <TableCell sortDirection={sortBy==='avg'?sortDir:false}>
                    <TableSortLabel active={sortBy==='avg'} direction={sortBy==='avg'?sortDir:'asc'} onClick={makeSortHandler('avg')}>
                      Ortalama
                    </TableSortLabel>
                  </TableCell>
                  <TableCell align="right">Sil</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {pageRows.map((t) => {
                  const checked = selected.includes(t.id);
                  return (
                    <TableRow
                      key={t.id}
                      hover
                      sx={{ cursor: 'pointer' }}
                      onClick={(e) => {
                        const tag = (e.target.closest('a,button,svg,path,input,label') || {}).tagName;
                        if (!tag) navigate(`/admin-panel/test-results/${t.id}`);
                      }}
                      selected={checked}
                    >
                      <TableCell padding="checkbox" onClick={(e) => e.stopPropagation()}>
                        <Checkbox
                          checked={checked}
                          onChange={() => toggleSelect(t.id)}
                          inputProps={{ 'aria-label': `Select ${t.title}` }}
                        />
                      </TableCell>
                      <TableCell>
                        <Stack direction="row" spacing={1} alignItems="center">
                          <Link component={RouterLink} to={`/t/${t.id}`} target="_blank" rel="noreferrer" underline="hover">
                            /t/{t.id}
                          </Link>
                          <Tooltip title="Dış linkte aç">
                            <IconButton component={RouterLink} to={`/t/${t.id}`} target="_blank" rel="noreferrer" size="small">
                              <OpenInNewIcon fontSize="inherit" />
                            </IconButton>
                          </Tooltip>
                        </Stack>
                      </TableCell>
                      <TableCell>{t.title}</TableCell>
                      <TableCell sx={{ maxWidth: 360 }}>
                        <Typography variant="body2" color="text.secondary" noWrap title={t.description}>{t.description}</Typography>
                      </TableCell>
                      <TableCell>{t.startAt ? new Date(t.startAt.seconds ? t.startAt.seconds * 1000 : t.startAt).toLocaleString() : '-'}</TableCell>
                      <TableCell>{t.endAt ? new Date(t.endAt.seconds ? t.endAt.seconds * 1000 : t.endAt).toLocaleString() : '-'}</TableCell>
                      <TableCell><Chip size="small" label={t._stats?.total ?? 0} /></TableCell>
                      <TableCell>{typeof t._stats?.avg === 'number' ? t._stats.avg.toFixed(2) : '0.00'}</TableCell>
                      <TableCell align="right" onClick={(e) => e.stopPropagation()}>
                        <Tooltip title="Sil">
                          <IconButton color="error" onClick={() => setConfirm({ open: true, id: t.id, title: t.title })} disabled={multiDeleting}>
                            <DeleteIcon />
                          </IconButton>
                        </Tooltip>
                      </TableCell>
                    </TableRow>
                  );
                })}
                {!loading && rows.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={9} align="center">
                      <Typography variant="body2" color="text.secondary">Henüz test yok.</Typography>
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </TableContainer>

          <Box sx={{ display: 'flex', justifyContent: 'flex-start', mt: 2 }}>
            <Pagination
              count={pageCount}
              page={page}
              onChange={(_, p) => setPage(p)}
              color="primary"
              size="small"
              showFirstButton
              showLastButton
            />
          </Box>
        </Paper>
      </Container>

      {/* Tekil silme dialog (mevcut) */}
      <Dialog open={confirm.open} onClose={() => setConfirm({ open: false, id: null, title: '' })}>
        <DialogTitle>Testi sil</DialogTitle>
        <DialogContent>
          <Typography>"{confirm.title}" testini silmek istediğinize emin misiniz?</Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setConfirm({ open: false, id: null, title: '' })}>Vazgeç</Button>
          <Button
            color="error"
            variant="contained"
            disabled={deleting || multiDeleting}
            onClick={async () => {
              if (!confirm.id) return;
              try {
                setDeleting(true);
                await deleteDoc(doc(db, 'tests', confirm.id));
                setRows((r) => r.filter((x) => x.id !== confirm.id));
                setSnack({ open: true, msg: 'Test silindi.', severity: 'success' });
                setConfirm({ open: false, id: null, title: '' });
                setSelected(sel => sel.filter(id => id !== confirm.id));
              } catch {
                setSnack({ open: true, msg: 'Silme hatası.', severity: 'error' });
              } finally {
                setDeleting(false);
              }
            }}
          >
            {deleting ? <CircularProgress size={18} /> : 'Sil'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Toplu silme onay dialog */}
      <Dialog open={multiConfirmOpen} onClose={() => multiDeleting ? null : setMultiConfirmOpen(false)}>
        <DialogTitle>Seçili Testleri Sil</DialogTitle>
        <DialogContent>
          <Typography>{selected.length} testi silmek üzeresiniz. Bu işlem geri alınamaz.</Typography>
        </DialogContent>
        <DialogActions>
          <Button disabled={multiDeleting} onClick={() => setMultiConfirmOpen(false)}>Vazgeç</Button>
          <Button
            color="error"
            variant="contained"
            disabled={multiDeleting}
            onClick={handleBulkDelete}
          >
            {multiDeleting ? <CircularProgress size={18} /> : 'Evet, Sil'}
          </Button>
        </DialogActions>
      </Dialog>

      {/* Silme sırasında genel Backdrop */}
      <Backdrop open={multiDeleting} sx={{ zIndex: (t) => t.zIndex.drawer + 10, color: '#fff' }}>
        <Stack spacing={2} alignItems="center">
          <CircularProgress color="inherit" />
          <Typography variant="body2">Seçili testler siliniyor...</Typography>
        </Stack>
      </Backdrop>

      {/* Snackbar geri bildirim */}
      <Snackbar
        open={snack.open}
        autoHideDuration={3000}
        onClose={() => setSnack(s => ({ ...s, open: false }))}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'center' }}
      >
        <MuiAlert
          onClose={() => setSnack(s => ({ ...s, open: false }))}
          severity={snack.severity}
          elevation={6}
          variant="filled"
          sx={{ fontWeight: 500 }}
        >
          {snack.msg}
        </MuiAlert>
      </Snackbar>
    </Box>
  );
}