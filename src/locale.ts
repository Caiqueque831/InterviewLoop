import { createContext, useContext } from 'react'
import type { Language } from './model'

export type Message = string | readonly [string, string]
export const LanguageContext = createContext<Language>('zh')

export function translate(language: Language, message: Message) {
  if (typeof message !== 'string') return message[language === 'zh' ? 0 : 1]
  const separator = message.indexOf(' / ')
  if (separator < 0) return message
  return language === 'zh' ? message.slice(0, separator) : message.slice(separator + 3)
}

export function useTranslation() {
  const language = useContext(LanguageContext)
  return (message: Message) => translate(language, message)
}
