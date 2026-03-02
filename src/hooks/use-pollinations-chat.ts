import { useState, useCallback } from 'react';

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface PollinationsChatOptions {
  model?: string;
  temperature?: number;
  max_tokens?: number;
  reasoning_effort?: 'minimal' | 'low' | 'medium' | 'high';
}

export function usePollinationsChat(
  initialMessages: ChatMessage[] = [],
  options: PollinationsChatOptions = {}
) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const sendMessage = useCallback(async (userMessage: string) => {
    if (!userMessage.trim()) return;

    const newUserMessage: ChatMessage = {
      role: 'user',
      content: userMessage
    };

    setMessages(prev => [...prev, newUserMessage]);
    setLoading(true);
    setError(null);

    try {
      const token = process.env.NEXT_PUBLIC_POLLINATIONS_TOKEN || process.env.POLLINATIONS_API_KEY;
      const headers: HeadersInit = {
        'Content-Type': 'application/json'
      };
      
      if (token) headers['Authorization'] = `Bearer ${token}`;

      const defaultModel = process.env.NEXT_PUBLIC_POLLINATIONS_TEXT_MODEL || 'openai';

      const payload: Record<string, unknown> = {
        model: options.model || defaultModel,
        messages: [...messages, newUserMessage]
      };

      if (options.max_tokens !== undefined) {
        payload.max_tokens = options.max_tokens;
      }

      const url = 'https://gen.pollinations.ai/v1/chat/completions';

      const response = await fetch(url, {
        method: 'POST',
        headers,
        body: JSON.stringify(payload)
      });

      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(`HTTP error! status: ${response.status} - ${errorText}`);
      }

      const result = await response.json();
      const assistantMessage: ChatMessage = {
        role: 'assistant',
        content: result.choices[0].message.content
      };

      setMessages(prev => [...prev, assistantMessage]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to send message');
    } finally {
      setLoading(false);
    }
  }, [messages, options.model, options.temperature, options.max_tokens, options.reasoning_effort]);

  const clearMessages = useCallback(() => {
    setMessages(initialMessages);
    setError(null);
  }, [initialMessages]);

  return {
    messages,
    loading,
    error,
    sendMessage,
    clearMessages
  };
}