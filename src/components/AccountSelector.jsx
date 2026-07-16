import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Search, ChevronDown, Check, Briefcase } from 'lucide-react';
import './AccountSelector.css';

const AccountSelector = ({
  value,
  onChange,
  accounts = [],
  includePersonal = true,
  allValue = 'ALL',
  allLabel = 'All Accounts (Combined)'
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [focusedIndex, setFocusedIndex] = useState(-1);

  const containerRef = useRef(null);
  const searchInputRef = useRef(null);
  const listRef = useRef(null);

  // Normalize options list
  const options = useMemo(() => {
    const list = [];
    
    // Add "All Accounts (Combined)"
    list.push({
      id: allValue,
      name: allLabel,
      isSpecial: true,
      type: 'all'
    });

    // Add funded accounts
    accounts.forEach(a => {
      list.push({
        id: a.id,
        name: a.account_name,
        broker: a.broker || 'Prop Firm',
        status: a.status || 'Active',
        phase: a.phase || 'Phase 1',
        isSpecial: false,
        type: 'funded'
      });
    });

    // Add "Personal"
    if (includePersonal) {
      list.push({
        id: 'personal',
        name: 'Personal Portfolio',
        broker: 'Self Funded',
        status: 'Active',
        isSpecial: true,
        type: 'personal'
      });
    }

    return list;
  }, [accounts, includePersonal, allValue, allLabel]);

  // Filter options by search text
  const filteredOptions = useMemo(() => {
    if (!search) return options;
    const q = search.toLowerCase();
    return options.filter(opt => 
      opt.name.toLowerCase().includes(q) || 
      (opt.broker && opt.broker.toLowerCase().includes(q))
    );
  }, [options, search]);

  // Currently selected option object
  const selectedOption = useMemo(() => {
    return options.find(opt => opt.id === value) || options[0];
  }, [options, value]);

  // Open/close dropdown
  const toggleDropdown = () => {
    setIsOpen(prev => !prev);
    setSearch('');
    setFocusedIndex(-1);
  };

  // Close dropdown
  const closeDropdown = () => {
    setIsOpen(false);
    setSearch('');
    setFocusedIndex(-1);
  };

  // Select an option
  const handleSelect = (opt) => {
    onChange(opt.id);
    closeDropdown();
  };

  // Focus search input when dropdown opens
  useEffect(() => {
    if (isOpen && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isOpen]);

  // Handle clicking outside to close
  useEffect(() => {
    const clickOutsideHandler = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        closeDropdown();
      }
    };
    document.addEventListener('mousedown', clickOutsideHandler);
    return () => document.removeEventListener('mousedown', clickOutsideHandler);
  }, []);

  // Keyboard navigation
  const handleKeyDown = (e) => {
    if (!isOpen) {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown') {
        e.preventDefault();
        setIsOpen(true);
      }
      return;
    }

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        setFocusedIndex(prev => {
          const next = prev + 1;
          if (next >= filteredOptions.length) return 0;
          return next;
        });
        break;
      case 'ArrowUp':
        e.preventDefault();
        setFocusedIndex(prev => {
          const next = prev - 1;
          if (next < 0) return filteredOptions.length - 1;
          return next;
        });
        break;
      case 'Enter':
        e.preventDefault();
        if (focusedIndex >= 0 && focusedIndex < filteredOptions.length) {
          handleSelect(filteredOptions[focusedIndex]);
        } else if (filteredOptions.length > 0) {
          handleSelect(filteredOptions[0]);
        }
        break;
      case 'Escape':
        e.preventDefault();
        closeDropdown();
        break;
      case 'Tab':
        closeDropdown();
        break;
      default:
        break;
    }
  };

  // Auto-scroll to focused option
  useEffect(() => {
    if (focusedIndex >= 0 && listRef.current) {
      const listEl = listRef.current;
      const focusedEl = listEl.children[focusedIndex];
      if (focusedEl) {
        const listRect = listEl.getBoundingClientRect();
        const focusedRect = focusedEl.getBoundingClientRect();
        if (focusedRect.bottom > listRect.bottom) {
          listEl.scrollTop += focusedRect.bottom - listRect.bottom + 4;
        } else if (focusedRect.top < listRect.top) {
          listEl.scrollTop -= listRect.top - focusedRect.top + 4;
        }
      }
    }
  }, [focusedIndex]);

  // Get status class for styling badges
  const getStatusClass = (status = '') => {
    const s = status.toLowerCase();
    if (s.includes('active') || s.includes('passed')) return 'active';
    if (s.includes('challenge')) return 'challenge';
    return 'active';
  };

  return (
    <div className="as-container" ref={containerRef} onKeyDown={handleKeyDown}>
      <button
        type="button"
        className={`as-trigger ${isOpen ? 'as-open' : ''}`}
        onClick={toggleDropdown}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <div className="as-trigger-content">
          <Briefcase size={15} style={{ color: 'var(--text-secondary)', flexShrink: 0 }} />
          <span className="as-trigger-label">
            {selectedOption ? selectedOption.name : allLabel}
          </span>
        </div>
        <ChevronDown size={14} className="as-trigger-chevron" />
      </button>

      {isOpen && (
        <div className="as-dropdown">
          <div className="as-search-container">
            <Search size={14} className="as-search-icon" />
            <input
              type="text"
              ref={searchInputRef}
              className="as-search-input"
              placeholder="Search account name..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setFocusedIndex(-1);
              }}
            />
          </div>

          <div className="as-options-list" ref={listRef} role="listbox">
            {filteredOptions.length === 0 ? (
              <div className="as-no-results">No accounts found</div>
            ) : (
              filteredOptions.map((opt, index) => {
                const isSelected = opt.id === value;
                const isFocused = index === focusedIndex;

                return (
                  <div
                    key={opt.id}
                    className={`as-option ${isSelected ? 'as-selected' : ''} ${isFocused ? 'as-focused' : ''}`}
                    onClick={() => handleSelect(opt)}
                    role="option"
                    aria-selected={isSelected}
                  >
                    <div className="as-option-main">
                      <span className={`as-option-name ${opt.isSpecial ? 'as-option-special' : ''}`}>
                        {opt.name}
                      </span>
                      {opt.broker && (
                        <span className="as-option-broker">
                          {opt.broker} {opt.phase ? `• ${opt.phase}` : ''}
                        </span>
                      )}
                    </div>
                    
                    <div className="as-option-meta">
                      {!opt.isSpecial && opt.status && (
                        <span className={`as-badge ${getStatusClass(opt.status)}`}>
                          {opt.status}
                        </span>
                      )}
                      {isSelected && (
                        <Check size={14} style={{ color: '#fff', flexShrink: 0 }} />
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AccountSelector;
