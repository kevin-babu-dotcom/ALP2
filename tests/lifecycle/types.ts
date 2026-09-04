export type ScoreSnapshot = {
  questionNumber: number;
  evaluationId: string;
  overall: number;
  overallConfidence: number;
  topics: Record<string, number>;
  topicConfidence: Record<string, number>;
  topicQuestions: Record<string, number>;
  topicEffective: Record<string, number>;
};
