import React, { useState, useRef, useEffect } from 'react';
import './Combobox.css';

interface ComboboxProps {
  id?: string;
  value: string;
  options: string[];
  optionLabels?: string[];
  onChange: (value: string) => void;
  onSaveCustom?: (value: string) => void;
  className?: string;
  placeholder?: string;
}

const Combobox: React.FC<ComboboxProps> = ({
  id,
  value,
  options,
  optionLabels,
  onChange,
  onSaveCustom,
  className = '',
  placeholder = 'Type or select...'
}) => {
  const getDisplayValue = (v: string) => {
    if (optionLabels && optionLabels.length === options.length) {
      const i = options.indexOf(v);
      return i >= 0 ? optionLabels[i] : v;
    }
    return v;
  };
  const [inputValue, setInputValue] = useState(getDisplayValue(value));
  const [isOpen, setIsOpen] = useState(false);
  const [filteredOptions, setFilteredOptions] = useState<string[]>(options);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setInputValue(getDisplayValue(value));
  }, [value, optionLabels]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => {
        document.removeEventListener('mousedown', handleClickOutside);
      };
    }
  }, [isOpen]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInputValue(newValue);
    onChange(newValue);

    if (newValue.trim() === '') {
      setFilteredOptions(options);
    } else {
      const filtered = options.filter((option, i) => {
        const label = (optionLabels && optionLabels[i] !== undefined) ? optionLabels[i] : option;
        return label.toLowerCase().includes(newValue.toLowerCase()) ||
          option.toLowerCase().includes(newValue.toLowerCase());
      });
      setFilteredOptions(filtered);
    }

    setIsOpen(true);
  };

  const handleInputFocus = () => {
    setIsOpen(true);
    setFilteredOptions(options);
  };

  const handleOptionSelect = (option: string) => {
    setInputValue(getDisplayValue(option));
    onChange(option);
    setIsOpen(false);
    inputRef.current?.blur();
  };

  const handleInputBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (relatedTarget && containerRef.current?.contains(relatedTarget)) {
      return;
    }
    setTimeout(() => {
      setIsOpen(false);
    }, 200);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmedValue = inputValue.trim();
      if (trimmedValue && !options.includes(trimmedValue)) {
        if (onSaveCustom) {
          onSaveCustom(trimmedValue);
        }
      }
      setIsOpen(false);
      inputRef.current?.blur();
    } else if (e.key === 'Escape') {
      setIsOpen(false);
      inputRef.current?.blur();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setIsOpen(true);
    }
  };

  const showCreateOption =
    !!onSaveCustom &&
    inputValue.trim() !== '' &&
    !options.some((opt) => opt.toLowerCase() === inputValue.trim().toLowerCase());

  return (
    <div ref={containerRef} className={`combobox-container ${className}`}>
      <div className="combobox-input-wrapper">
        <input
          ref={inputRef}
          id={id}
          type="text"
          value={inputValue}
          onChange={handleInputChange}
          onFocus={handleInputFocus}
          onBlur={handleInputBlur}
          onKeyDown={handleKeyDown}
          className="combobox-input form-control"
          placeholder={placeholder}
        />
        <span className="combobox-arrow">▼</span>
      </div>
      
      {isOpen && (filteredOptions.length > 0 || showCreateOption) && (
        <div className="combobox-dropdown">
          {filteredOptions.map((option) => (
            <div
              key={option}
              className="combobox-option"
              onClick={() => handleOptionSelect(option)}
              onMouseDown={(e) => e.preventDefault()}
            >
              {getDisplayValue(option)}
            </div>
          ))}
          {showCreateOption && (
            <div
              className="combobox-option combobox-option-create"
              onClick={() => {
                const trimmedValue = inputValue.trim();
                if (trimmedValue && onSaveCustom) {
                  onSaveCustom(trimmedValue);
                  handleOptionSelect(trimmedValue);
                }
              }}
              onMouseDown={(e) => e.preventDefault()}
            >
              + Create "{inputValue.trim()}"
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default Combobox;

