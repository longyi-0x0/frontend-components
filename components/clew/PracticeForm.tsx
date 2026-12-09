import React, { useId, useRef, useState } from 'react';
import './practice-form.css';

type PracticeResult = { score: number; message: string };

type ClewPracticeFormProps = {
  quiz: {
    questions: readonly {
      prompt: string;
      choices: readonly string[];
      correctIndex: number;
      explanation: string;
    }[];
    draftAnswers?: readonly number[];
  };
  onSubmit: (answers: readonly number[]) => Promise<PracticeResult>;
  onAnswerChange: (questionIndex: number, choiceIndex: number) => Promise<void>;
  onAnswerSaveError: (questionIndex: number, error: unknown) => void;
  onClose: () => void;
};

export function ClewPracticeForm({ quiz, onSubmit, onAnswerChange, onAnswerSaveError, onClose }: ClewPracticeFormProps) {
  const formId = useId();
  const questionList = useRef<HTMLDivElement>(null);
  const [answers, setAnswers] = useState(() => quiz.draftAnswers ?? quiz.questions.map(() => -1));
  const [result, setResult] = useState<PracticeResult | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState('');
  const total = quiz.questions.length;
  const answered = answers.filter(answer => answer !== -1).length;

  function choose(questionIndex: number, choiceIndex: number) {
    setAnswers(current => current.map((answer, index) => index === questionIndex ? choiceIndex : answer));
    void onAnswerChange(questionIndex, choiceIndex).catch(failure => onAnswerSaveError(questionIndex, failure));
  }

  async function submit() {
    setError('');
    setPending(true);
    try {
      setResult(await onSubmit(answers));
      questionList.current?.scrollTo(0, 0);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : '无法保存测试结果，请重试');
    } finally {
      setPending(false);
    }
  }

  return (
    <form className="clew-practice-form" onSubmit={event => {
      event.preventDefault();
      if (!pending && result === null && answered === total) void submit();
    }}>
      <div className="clew-practice-progress">
        <div className="clew-practice-progress-label">
          <span>{result ? '答题解析' : '练习测试'}</span>
          <span>{result ? `答对 ${result.score} / ${total} 题` : `已答 ${answered} / ${total} 题`}</span>
        </div>
        <progress aria-label={result ? '答对题数' : '答题进度'} value={result ? result.score : answered} max={total} />
      </div>
      <div className="clew-practice-questions" ref={questionList}>
        {result && <p className="clew-practice-result" role="status">{result.message}</p>}
        {quiz.questions.map((question, questionIndex) => (
          <fieldset className="clew-practice-question" key={questionIndex} disabled={result !== null || pending}>
            <legend className="clew-practice-prompt">{questionIndex + 1}. {question.prompt}</legend>
            <div className="clew-practice-options">
              {question.choices.map((choice, choiceIndex) => (
                <label className="clew-practice-choice" key={choiceIndex}>
                  <input type="radio" name={`${formId}-${questionIndex}`} checked={answers[questionIndex] === choiceIndex}
                    onChange={() => choose(questionIndex, choiceIndex)} />
                  <span>{choice}</span>
                </label>
              ))}
            </div>
            {result !== null && <p className="clew-practice-explanation">
              <strong>{answers[questionIndex] === question.correctIndex ? '答对了' : '答错了'}</strong>
              <span>正确答案是「{question.choices[question.correctIndex]}」</span>
              {question.explanation && <span>{question.explanation}</span>}
            </p>}
          </fieldset>
        ))}
      </div>
      <div className="clew-practice-footer">
        {error && <p className="clew-practice-error" role="alert">{error}</p>}
        {result === null
          ? <>
            <span>选择后自动保存</span>
            <button type="submit" className="mod-cta" disabled={pending || answered < total}>
              {pending ? '正在提交…' : '提交测试'}
            </button>
          </>
          : <button type="button" className="mod-cta" onClick={onClose}>完成</button>}
      </div>
    </form>
  );
}
