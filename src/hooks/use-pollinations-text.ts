import { useState, useEffect } from 'react';

export interface PollinationsTextOptions {
  model?: string;
  seed?: number;
  system?: string;
}

const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

export function usePollinationsText(
  prompt: string,
  options: PollinationsTextOptions = {}
) {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!prompt) {
      setText(null);
      setLoading(false);
      return;
    }

    let isCancelled = false;

    const generateText = async (retryCount = 0) => {
      if (isCancelled) return;

      setLoading(true);
      setError(null);
      setText(null);

      try {
        const defaultModel = process.env.NEXT_PUBLIC_POLLINATIONS_TEXT_MODEL || 'openai';

        const payload: any = {
          model: options.model || defaultModel,
          messages: [
            ...(options.system ? [{ role: 'system', content: options.system }] : []),
            { role: 'user', content: prompt }
          ],
          seed: options.seed,
          stream: false,
        };

        const token = process.env.NEXT_PUBLIC_POLLINATIONS_TOKEN || process.env.POLLINATIONS_API_KEY;
        const headers: HeadersInit = {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        };
        
        if (token) headers['Authorization'] = `Bearer ${token}`;

        const response = await fetch('https://gen.pollinations.ai/v1/chat/completions', {
          method: 'POST',
          headers,
          body: JSON.stringify(payload),
        });
        
        if (!response.ok) {
          const errorBody = await response.text();
          
          if (response.status === 429 && retryCount < 3) {
            const waitTime = Math.pow(2, retryCount) * 2000;
            await sleep(waitTime);
            return generateText(retryCount + 1);
          }

          if (response.status >= 500 && retryCount < 2) {
            const waitTime = 3000;
            await sleep(waitTime);
            return generateText(retryCount + 1);
          }

          throw new Error(`HTTP error! status: ${response.status} - ${errorBody}`);
        }
        
        const result = await response.json();
        
        if (isCancelled) return;

        const content = result.choices?.[0]?.message?.content || '';
        
        if (!content) {
          throw new Error('Empty response from API');
        }
        
        setText(content);
      } catch (err) {
        if (isCancelled) return;
        
        const errorMessage = err instanceof Error ? err.message : 'Failed to generate text';
        
        if (errorMessage.includes('429')) {
          setError('Too many requests. Please wait a moment and try again.');
        } else if (errorMessage.includes('502') || errorMessage.includes('503')) {
          setError('Service temporarily unavailable. Please try again in a moment.');
        } else if (errorMessage.includes('Empty response')) {
          setError('No content generated. Please try again with a different prompt.');
        } else {
          setError(`Failed to generate text: ${errorMessage}`);
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    };

    generateText();

    return () => {
      isCancelled = true;
    };
  }, [prompt, options.model, options.seed, options.system]);

  return { text, loading, error };
}