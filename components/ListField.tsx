import { useState } from 'preact/hooks';

interface Props {
  value: string[];
  placeholder: string;
  parse: (text: string) => string[];
  onChange: (value: string[]) => void;
}

// Preserve separators and incomplete entries while the user is typing.
// The parent remounts this field when the selected project changes.
export function ListField({ value, placeholder, parse, onChange }: Props) {
  const [text, setText] = useState(() => value.join(', '));
  return (
    <input type="text" placeholder={placeholder} value={text} onInput={event => {
      const next = event.currentTarget.value;
      setText(next);
      onChange(parse(next));
    }} />
  );
}
