import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import ChatbotPage from './page'

// Mock useChat from @ai-sdk/react
const mockSetInput = vi.fn();
const mockHandleInputChange = vi.fn();
const mockHandleSubmit = vi.fn();

vi.mock('@ai-sdk/react', () => ({
  useChat: () => ({
    messages: [],
    input: '',
    handleInputChange: mockHandleInputChange,
    handleSubmit: mockHandleSubmit,
    isLoading: false,
    error: null,
    setInput: mockSetInput,
  }),
}));

// Mock UI components to avoid issues with their internal implementation or missing context
vi.mock('@/components/ui/button', () => ({
  Button: ({ children, ...props }: any) => <button {...props}>{children}</button>,
}));
vi.mock('@/components/ui/card', () => ({
  Card: ({ children, className, onClick }: any) => (
    <div className={className} onClick={onClick} data-testid="card">
      {children}
    </div>
  ),
  CardContent: ({ children, className }: any) => (
    <div className={className}>{children}</div>
  ),
}));
vi.mock('@/components/ui/badge', () => ({
  Badge: ({ children }: any) => <div>{children}</div>,
}));

// Mock Lucide icons
vi.mock('lucide-react', () => ({
  MessageCircle: () => <span>Icon</span>,
  Send: () => <span>Icon</span>,
  Loader2: () => <span>Icon</span>,
  Database: () => <span>Icon</span>,
  Sparkles: () => <span>Icon</span>,
  Brain: () => <span>Icon</span>,
}));

// Mock scrollIntoView
window.HTMLElement.prototype.scrollIntoView = vi.fn();

describe('ChatbotPage', () => {
  it('updates input when example question is clicked', async () => {
    render(<ChatbotPage />);

    // Find the example card
    const exampleText = "Quali sono le applicazioni più critiche?";
    const exampleCard = screen.getByText(`• ${exampleText}`);

    // Click it
    fireEvent.click(exampleCard);

    // Verify setInput was called with the correct text
    expect(mockSetInput).toHaveBeenCalledWith(exampleText);
    
    // Verify setInput was called exactly once
    expect(mockSetInput).toHaveBeenCalledTimes(1);
  });

  it('renders the initial empty state correctly', () => {
    render(<ChatbotPage />);
    expect(screen.getByText('Inizia una conversazione')).toBeDefined();
    expect(screen.getByText('Esempi di domande che puoi fare:')).toBeDefined();
  });
});
