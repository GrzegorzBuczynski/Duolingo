import MultipleChoice from './MultipleChoice'
import Typing from './Typing'
import WordBlocks from './WordBlocks'
import MatchingPairs from './MatchingPairs'
import ListeningTyping from './ListeningTyping'
import SentenceTiles from './SentenceTiles'

/** onPairResult(question, indeksPary, zPomylka) - tylko pary; pozwala przesuwac karty w kontenerach. */
export default function AnswerArea({ question, locked, onAnswer, onPairResult }) {
  if (question.type === 'multiple_choice') {
    return <MultipleChoice question={question} locked={locked} onSelect={onAnswer} />
  }
  if (question.type === 'typing') {
    return <Typing locked={locked} onAnswerChange={onAnswer} />
  }
  if (question.type === 'word_blocks') {
    return <WordBlocks question={question} locked={locked} onAnswerChange={onAnswer} />
  }
  if (question.type === 'matching') {
    return (
      <MatchingPairs
        question={question}
        locked={locked}
        onAnswerChange={onAnswer}
        onPairResult={onPairResult && ((index, missed) => onPairResult(question, index, missed))}
      />
    )
  }
  if (question.type === 'listening') {
    return <ListeningTyping question={question} locked={locked} onAnswerChange={onAnswer} />
  }
  if (question.type === 'sentence_tiles') {
    return <SentenceTiles question={question} locked={locked} onAnswerChange={onAnswer} />
  }
  return null
}
