
export interface AssistantToolCall {
  readonly id: string;
  readonly name: string;
  readonly arguments: string;
}

export interface UserMessage {
  readonly role: "user";
  readonly content: string;
}

export interface AssistantMessage {
  readonly role: "assistant";
  readonly content: string | null;
  readonly toolCalls: readonly AssistantToolCall[];
}

export interface ToolResultMessage {
  readonly role: "tool";
  readonly toolCallId: string;
  readonly content: string;
}

export type ConversationMessage = UserMessage | AssistantMessage | ToolResultMessage;

export interface AssistantAppContext {
  readonly screen: string;
  readonly isSignedIn: boolean;
  readonly accessibilityProfiles: readonly string[];
  readonly origin: string | null;
  readonly destination: string | null;
  readonly hasRoute: boolean;
  readonly navigationMode: "planning" | "active" | "arrived";
}

export interface AssistantTurnRequest {
  readonly messages: readonly ConversationMessage[];
  readonly context: AssistantAppContext;
}
