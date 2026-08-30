import MultipleChoice from './MultipleChoice'
import Typing from './Typing'
import WordBlocks from './WordBlocks'
import MatchingPairs from './MatchingPairs'
import ListeningTyping from './ListeningTyping'

export default function AnswerArea({ question, locked, onAnswer }) {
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
    return <MatchingPairs question={question} locked={locked} onAnswerChange={onAnswer} />
  }
  if (question.type === 'listening') {
    return <ListeningTyping question={question} locked={locked} onAnswerChange={onAnswer} />
  }
  return null
}
