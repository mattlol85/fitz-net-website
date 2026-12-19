// The API supplies permission-filtered display names. Never use worker IDs or addresses as labels.
const address = /(?:\d{1,3}\.){3}\d{1,3}|::|(?:[\da-f]{1,4}:){3}|:\/\//i;
export const displayLabel = (value) =>
  typeof value === 'string' && !address.test(value) ? value.trim() : '';

function applyActivity(message, data) {
  const previous = message.activity;
  if (
    message.status !== 'streaming' || !data?.requestId || data.requestId !== message.id ||
    !Number.isSafeInteger(data.sequence) || data.sequence <= (previous?.sequence ?? -1) ||
    previous?.state === 'terminated' || !['queued', 'loading', 'generating', 'terminated'].includes(data.state)
  ) return message;

  // Each snapshot replaces the previous set, including when fewer machines are active.
  const assignments = data.state !== 'terminated' && Array.isArray(data.assignments)
    ? data.assignments.map((pair) => ({
        workerName: displayLabel(pair?.workerName) || 'Worker',
        model: displayLabel(pair?.model) || 'Private model',
      }))
    : [];
  return {
    ...message,
    live: null,
    activity: { state: data.state, sequence: data.sequence, assignments },
  };
}

/**
 * Folds a turn stream event (docs/ai-chat-contract.md section 7.2) into the assistant message
 * that is being generated. Returns a new message; unknown events leave it untouched.
 *
 * Besides the server's Message fields the client keeps transient fields:
 *   activity      latest assignment snapshot for this assistant ID
 *   live          { phase, text } while the node loads the model or fails over, else null
 *   alternatives  the `error` event's one-click failover targets (part 2 renders them)
 */
export function applyTurnEvent(message, name, data) {
  switch (name) {
    case 'meta':
      return {
        ...message,
        id: data.assistantMessageId ?? message.id,
        live: null,
        generation: {
          ...message.generation,
          nodeId: data.nodeId,
          nodeName: displayLabel(data.nodeName),
          model: data.model,
          auto: Boolean(data.auto),
          presetId: data.presetId ?? null,
          contextLength: data.contextLength ?? null,
        },
        context: data.context ?? null,
      };

    case 'activity':
      return applyActivity(message, data);

    case 'status':
      if (message.activity) return message;
      if (data.phase === 'loading_model') {
        const model = data.model || message.generation?.model;
        const node = message.generation?.nodeName;
        return {
          ...message,
          live: {
            phase: data.phase,
            text: model && node ? `Loading ${model} on ${node}…` : data.message || 'Loading the model…',
          },
        };
      }
      if (data.phase === 'failover') {
        return { ...message, live: { phase: data.phase, text: data.message || 'Trying another node…' } };
      }
      return { ...message, live: null };

    case 'thinking':
      return { ...message, live: null, thinking: `${message.thinking || ''}${data.content || ''}` };

    case 'token':
      return { ...message, live: null, content: `${message.content || ''}${data.content || ''}` };

    case 'done':
      return {
        ...message,
        id: data.messageId ?? message.id,
        status: 'complete',
        activity: null,
        live: null,
        contextOverflow: Boolean(data.contextOverflow),
        generation: {
          ...message.generation,
          promptTokens: data.promptTokens,
          completionTokens: data.completionTokens,
          contextLength: data.contextLength ?? message.generation?.contextLength ?? null,
          finishReason: data.finishReason,
          ...data.stats,
        },
      };

    case 'error':
      return {
        ...message,
        id: data.messageId ?? message.id,
        status: 'error',
        activity: null,
        live: null,
        error: { code: data.code, message: data.message },
        retryable: data.retryable,
        alternatives: data.alternatives ?? [],
        generation: message.generation ? { ...message.generation, finishReason: 'error' } : message.generation,
      };

    default:
      return message;
  }
}
