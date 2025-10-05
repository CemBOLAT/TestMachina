import {
  Paper, Stack, Typography, IconButton, Button, TextField,
  MenuItem, Grid, Fade
} from '@mui/material';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import PhotoCamera from '@mui/icons-material/PhotoCamera';
import CloseIcon from '@mui/icons-material/Close';
import { useCloudinaryUpload } from '../hooks/useCloudinaryUpload';

const abc = ['A', 'B', 'C', 'D'];
const IMG_MAX_FILE_BYTES = 5 * 1024 * 1024;

export default function QuestionCard({
  index,
  question,
  onRemove,
  onUpdate,
  onChoiceCountChange
}) {
  const { upload } = useCloudinaryUpload();

  const handleImage = async (file) => {
    if (!file) {
      onUpdate({ imageUrl: '', imagePreview: '', uploading: false, uploadProgress: 0, uploadError: '' });
      return;
    }
    if (file.size > IMG_MAX_FILE_BYTES) {
      onUpdate({ uploadError: '5MB üstü dosya.', imagePreview: '', imageUrl: '' });
      return;
    }
    const preview = URL.createObjectURL(file);
    onUpdate({ imagePreview: preview, uploading: true, uploadProgress: 0, uploadError: '', imageUrl: '' });
    try {
      const url = await upload(file, (p) => onUpdate({ uploadProgress: p }));
      onUpdate({ imageUrl: url, uploading: false, uploadProgress: 100 });
    } catch (e) {
      onUpdate({ uploading: false, uploadProgress: 0, uploadError: e.message || 'Yükleme hatası' });
    }
  };

  const changeChoice = (idx, val) => {
    const next = question.choices.slice();
    next[idx] = val;
    onUpdate({ choices: next });
  };

  return (
    <Paper variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
      <Stack spacing={2}>
        <Stack direction="row" justifyContent="space-between" alignItems="center">
          <Typography fontWeight={700}>Soru {index + 1}</Typography>
          <IconButton color="error" onClick={onRemove}><DeleteOutlineIcon /></IconButton>
        </Stack>

        <Stack direction="row" spacing={2} flexWrap="wrap">
          <Button
            component="label"
            variant="outlined"
            startIcon={<PhotoCamera />}
          >
            Görsel Ekle
            <input hidden type="file" accept="image/*" onChange={(e) => handleImage(e.target.files?.[0] || null)} />
          </Button>
          {question.imagePreview && (
            <Fade in appear>
              <Stack direction="row" spacing={1} alignItems="center">
                <img
                  src={question.imagePreview}
                  alt="preview"
                  style={{ width: 120, height: 72, objectFit: 'cover', borderRadius: 8, border: '1px solid #ddd' }}
                />
                <IconButton size="small" onClick={() => handleImage(null)}>
                  <CloseIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Fade>
          )}
        </Stack>
        {question.uploading && (
          <Typography variant="caption" color="primary.main">
            Yükleniyor... %{question.uploadProgress}
          </Typography>
        )}
        {question.uploadError && (
          <Typography variant="caption" color="error.main">
            {question.uploadError}
          </Typography>
        )}
        {question.imageUrl && !question.uploading && !question.uploadError && (
          <Typography variant="caption" color="success.main">
            Yüklendi.
          </Typography>
        )}

        <TextField
          label="Soru Metni"
          value={question.text}
          onChange={(e) => onUpdate({ text: e.target.value })}
          multiline
          required
        />

        <Stack direction="row" spacing={2}>
          <TextField
            select
            label="Şık Sayısı"
            value={question.choiceCount}
            onChange={(e) => onChoiceCountChange(e.target.value)}
            sx={{ minWidth: 140 }}
          >
            {[2, 3, 4].map(n => <MenuItem key={n} value={n}>{n}</MenuItem>)}
          </TextField>
          <TextField
            select
            label="Doğru Şık"
            value={question.correctIndex >= 0 ? question.correctIndex : ''}
            onChange={(e) => onUpdate({ correctIndex: e.target.value === '' ? -1 : parseInt(e.target.value, 10) })}
            sx={{ minWidth: 140 }}
          >
            <MenuItem value="">Seçilmedi</MenuItem>
            {Array.from({ length: question.choiceCount }).map((_, i) =>
              <MenuItem key={i} value={i}>{`Şık ${abc[i]}`}</MenuItem>
            )}
          </TextField>
        </Stack>

        <Grid container spacing={2}>
          {question.choices.slice(0, question.choiceCount).map((c, idx) => (
            <Grid item xs={12} md={6} key={idx}>
              <TextField
                label={`Şık ${abc[idx]}`}
                value={c}
                onChange={(e) => changeChoice(idx, e.target.value)}
                fullWidth
                required
                focused={question.correctIndex === idx}
              />
            </Grid>
          ))}
        </Grid>
      </Stack>
    </Paper>
  );
}
