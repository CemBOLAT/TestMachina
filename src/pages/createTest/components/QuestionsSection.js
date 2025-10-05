import { Stack, Collapse } from '@mui/material';
import QuestionCard from './QuestionCard';

export default function QuestionsSection({
  questions,
  onAdd,
  onRemove,
  onUpdate,
  onChoiceCountChange
}) {
  return (
    <Stack spacing={2}>
      {questions.map((q, i) => (
        <Collapse key={q.id} in appear timeout={250 + i * 70}>
          <QuestionCard
            index={i}
            question={q}
            onRemove={() => onRemove(q.id)}
            onUpdate={(patch) => onUpdate(q.id, patch)}
            onChoiceCountChange={(val) => onChoiceCountChange(q.id, val)}
          />
        </Collapse>
      ))}
    </Stack>
  );
}
