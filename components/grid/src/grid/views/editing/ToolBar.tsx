import { Button } from '@syncfusion/react-buttons/src/button/button';
import { Color, Variant } from '@syncfusion/react-base/src/enums';
import { createPortal } from 'react-dom';
import { Toolbar, ToolbarItem, ToolbarSpacer } from '@syncfusion/react-navigations/src/toolbar/index';
import {
    JSX,
    KeyboardEvent as ReactKeyboardEvent,
    RefObject,
    useCallback,
    useEffect,
    useMemo,
    useRef,
    useState
} from 'react';
import { ToolbarAPI, ToolbarClickEvent, ToolbarItemProps, ToolbarConfig } from '../../types/toolbar.interfaces';
import { MutableGridBase } from '../../types/interfaces';
import { SelectionModel } from '../../types/selection.interfaces';
import { editModule } from '../../types/edit.interfaces';
import { searchModule } from '../../types/search.interfaces';
import { FindAPI } from '../../types/find.interfaces';
import { useGridComputedProvider, useGridMutableProvider } from '../../contexts/GridProviders';
import { IL10n } from '@syncfusion/react-base/src/l10n';
import { Position } from '@syncfusion/react-base/src/enums';
import { ChevronDownFillIcon } from '@syncfusion/react-icons/src/icons/chevron-down-fill';
import { ChevronLeftIcon } from '@syncfusion/react-icons/src/icons/chevron-left';
import { ChevronRightIcon } from '@syncfusion/react-icons/src/icons/chevron-right';
import { CloseIcon } from '@syncfusion/react-icons/src/icons/close';
import { EditIcon } from '@syncfusion/react-icons/src/icons/edit';
import { PlusIcon } from '@syncfusion/react-icons/src/icons/plus';
import { SaveIcon } from '@syncfusion/react-icons/src/icons/save';
import { SearchIcon } from '@syncfusion/react-icons/src/icons/search';
import { TrashIcon } from '@syncfusion/react-icons/src/icons/trash';
import { IncreaseIndentIcon } from '@syncfusion/react-icons/src/icons/increase-indent';
import { DecreaseIndentIcon } from '@syncfusion/react-icons/src/icons/decrease-indent';
import { PrintIcon } from '@syncfusion/react-icons/src/icons/print';
import { ExportPdfIcon } from '@syncfusion/react-icons/src/icons/export-pdf';
import { ExportExcelIcon } from '@syncfusion/react-icons/src/icons/export-excel';
import { ExportCsvIcon } from '@syncfusion/react-icons/src/icons/export-csv';
import { UndoIcon } from '@syncfusion/react-icons/src/icons/undo';
import { RedoIcon } from '@syncfusion/react-icons/src/icons/redo';
import { ArrowLeftIcon } from '@syncfusion/react-icons/src/icons/arrow-left';
import { FilterIcon } from '@syncfusion/react-icons/src/icons/filter';
import { FilterActiveIcon } from '@syncfusion/react-icons/src/icons/filter-active';
import { SortAscendingListIcon } from '@syncfusion/react-icons/src/icons/sort-ascending-list';
import { MoreVerticalFilledIcon } from '@syncfusion/react-icons/src/icons/more-vertical-filled';
import { ColumnsIcon } from '@syncfusion/react-icons/src/icons/columns';
import { isNullOrUndefined } from '@syncfusion/react-base/src/util';
import type { AdaptiveModuleType } from '../../types/adaptive.interfaces';
import { RowRenderingMode } from '../../types/enum';
import { ColumnProps } from '../../types/column.interfaces';
import { InputBase, renderClearButton, renderFloatLabelElement } from '@syncfusion/react-inputs/src/common/inputbase';

// Constants for CSS classes to avoid hardcoding
const INPUT_GROUP: string = 'sf-input-group';
const CONTROL: string = 'sf-control';
const MEDIUM: string = 'sf-medium';
const OUTLINE: string = 'sf-outline';
const GRID_SEARCH: string = 'sf-grid-search';
const GRID_FIND: string = 'sf-grid-find';
const FIND_BUTTON: string = 'sf-grid-find-button';
const FIND_STATUS: string = 'sf-grid-find-status';
const FIND_STATUS_SLOT: string = 'sf-grid-find-status-slot';
const FIND_FIXED_WIDTH_PX: number = 300;
const INPUT_FOCUS: string = 'sf-input-focus';
const TOOLBAR_ITEM: string = 'sf-toolbar-item';
const SEARCH_WRAPPER: string = 'sf-search-wrapper';
const OVERFLOW_MENU_WIDTH: number = 180;
const OVERFLOW_MENU_HEIGHT: number = 134;
const INPUT_ICON: string = 'sf-input-icon';
const SEARCH_ICON: string = 'sf-search-icon';
const GRID: string = 'sf-grid';

// Constants for hardcoded strings
const SEARCH_PLACEHOLDER: string = 'Search';
const SEARCH_BUTTON_LABEL: string = 'searchButtonLabel';
const FIND_PLACEHOLDER: string = 'Find...';
const FIND_INPUT_LABEL: string = 'findInputLabel';
const FIND_PREVIOUS_LABEL: string = 'findPreviousButtonLabel';
const FIND_NEXT_LABEL: string = 'findNextButtonLabel';
const FIND_MATCHES_LABEL: string = 'findMatchesLabel';
const FIND_NO_MATCHES_LABEL: string = 'findNoMatchesLabel';
const COLUMN_CHOOSER_TITLE: string = 'Column Chooser';

/**
 * Search Input Wrapper Component using InputBase similar to FilterBar pattern
 *
 * @param {Object} props - The component props
 * @param {string} props.gridId - The ID of the grid
 * @param {IL10n} props.localization - The localization object
 * @param {searchModule} [props.searchModule] - The search module
 * @param {Function} [props.handleClick] - The click handler
 * @param {boolean} [props.allowKeyboard] - To allow keyboard
 * @param {boolean} [props.disabled] - To allow disabled
 * @returns {JSX.Element} - The rendered SearchInputWrapper component
 */
const SearchInputWrapper: React.FC<{
    gridId: string;
    localization: IL10n;
    searchModule?: searchModule;
    handleClick?: (args: React.MouseEvent<HTMLInputElement>) => void;
    allowKeyboard?: boolean;
    disabled?: boolean;
}> = ({ gridId, localization, searchModule, handleClick, allowKeyboard, disabled }: {
    gridId: string;
    localization: IL10n;
    searchModule?: searchModule;
    handleClick?: (args: React.MouseEvent<HTMLInputElement>) => void;
    allowKeyboard?: boolean;
    disabled?: boolean;
}): JSX.Element => {
    const [searchValue, setSearchValue] = useState<string>(
        disabled ? '' : searchModule?.searchSettings?.value ?? ''
    );
    const [isFocused, setIsFocused] = useState<boolean>(false);
    const searchInputRef: RefObject<HTMLInputElement> = useRef<HTMLInputElement>(null);
    const debounceTimerRef: RefObject<NodeJS.Timeout | null> = useRef<NodeJS.Timeout | null>(null);

    useEffect(() => {
        setSearchValue(searchModule?.searchSettings?.value ?? '');
    }, [searchModule?.searchSettings?.value]);

    // Cleanup debounce timer on unmount
    useEffect(() => {
        return () => {
            if (debounceTimerRef.current) {
                clearTimeout(debounceTimerRef.current);
                debounceTimerRef.current = null;
            }
        };
    }, []);

    const clearInput: () => void = useCallback((e?: React.MouseEvent) => {
        // Prevent default and stop propagation if event is provided
        if (e) {
            e.preventDefault();
            e.stopPropagation();
        }
        // Cancel any pending debounce timer
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
        }
        setSearchValue('');
        searchModule?.search('');

        // Ensure input gets focus but after a short delay to let events settle
        setTimeout(() => {
            searchInputRef.current?.focus();
        }, 0);
    }, [searchModule]);

    const handleSearch: (value: string) => void = useCallback((value: string) => {
        // Cancel any pending debounce timer before submitting
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
        }
        searchModule?.search(value);
    }, [searchModule]);

    const scheduleImmediateSearch: (value: string) => void = useCallback((value: string) => {
        // Only schedule if in Immediate mode
        if (searchModule?.searchSettings?.mode !== 'Immediate') {
            return;
        }

        // Cancel any pending timer
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
        }

        // Schedule new search after delay
        const delay: number = searchModule?.searchSettings?.immediateModeDelay ?? 1500;
        debounceTimerRef.current = setTimeout(() => {
            debounceTimerRef.current = null;
            searchModule?.search(value);
        }, delay);
    }, [searchModule]);

    const handleKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void = useCallback((e: React.KeyboardEvent<HTMLInputElement>) => {
        if (e.key === 'Enter' || e.key === 'Tab' || (e.shiftKey && e.key === 'Tab')) {
            if (e.key === 'Enter') {
                e.preventDefault(); // Prevent default to avoid focus movement
                e.stopPropagation(); // Stop propagation to avoid grid focus handlers
            }
            handleSearch(searchValue);
        } else if (e.key === 'Escape') {
            clearInput();
        }
    }, [searchValue, handleSearch, clearInput]);

    const handleChange: (e: React.ChangeEvent<HTMLInputElement>) => void = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
        const newValue: string = e.target.value;
        setSearchValue(newValue);
        // Trigger immediate mode debounce if enabled
        scheduleImmediateSearch(newValue);
    }, [scheduleImmediateSearch]);

    const handleFocus: () => void = useCallback(() => {
        setIsFocused(true);
    }, []);

    const handleBlur: () => void = useCallback(() => {
        setIsFocused(false);
    }, []);

    // Memoized click handler for search icon
    const handleSearchIconClick: (e: React.MouseEvent<HTMLSpanElement>) => void = useCallback((e: React.MouseEvent<HTMLSpanElement>) => {
        e.preventDefault();
        e.stopPropagation();
        // Cancel any pending debounce before submitting
        if (debounceTimerRef.current) {
            clearTimeout(debounceTimerRef.current);
            debounceTimerRef.current = null;
        }
        handleSearch(searchValue);
        searchInputRef.current?.focus();
    }, [searchValue, handleSearch]);

    const searchId: string = `${gridId}_searchbar`;
    // const displayedSearchValue: string = disabled ? '' : searchValue;
    const focusClass: string = isFocused ? ` ${INPUT_FOCUS}` : '';

    return (
        <div className={`${INPUT_GROUP} ${CONTROL} ${MEDIUM} ${GRID_SEARCH}${focusClass}`}>
            <InputBase
                ref={searchInputRef}
                id={searchId}
                tabIndex={0}
                placeholder={SEARCH_PLACEHOLDER}
                value={disabled ? '' : searchValue}
                onClick={handleClick}
                onChange={handleChange}
                onKeyDown={allowKeyboard ? handleKeyDown : undefined}
                onFocus={handleFocus}
                onBlur={handleBlur}
                disabled={disabled}
            />
            {renderFloatLabelElement(
                'Never',
                isFocused,
                searchValue,
                localization?.getConstant(SEARCH_BUTTON_LABEL),
                searchId
            )}
            {renderClearButton(searchValue, clearInput)}
            <span
                id={`${gridId}_searchbutton`}
                className={`${INPUT_ICON} ${SEARCH_ICON}`}
                role="button"
                title={localization?.getConstant(SEARCH_BUTTON_LABEL)}
                onClick={handleSearchIconClick}
            >
                <SearchIcon key={`${gridId}_searchicon`}/>
            </span>
        </div>
    );
};

/**
 * Find input and match-navigation controls for the Grid toolbar.
 *
 * @param {Object} props - The Find toolbar properties.
 * @param {string} props.gridId - The Grid identifier.
 * @param {IL10n} props.localization - The Grid localization service.
 * @param {FindAPI} [props.findModule] - The Find state and navigation API.
 * @returns {JSX.Element} The Find input, navigation buttons, and match status.
 */
const FindInputWrapper: React.FC<{
    gridId: string;
    localization: IL10n;
    findModule?: FindAPI;
}> = ({ gridId, localization, findModule }: {
    gridId: string;
    localization: IL10n;
    findModule?: FindAPI;
}): JSX.Element => {
    const [query, setQuery] = useState<string>(findModule?.query ?? '');
    const [isFocused, setIsFocused] = useState<boolean>(false);
    const [isOpen, setIsOpen] = useState<boolean>(true);
    const findInputRef: RefObject<HTMLInputElement> = useRef<HTMLInputElement>(null);
    const focusOnOpenRef: RefObject<boolean> = useRef<boolean>(false);
    // Underlying clear-button DOM element, captured while the button is focused.
    // Used only to detect the focused button's removal and restore focus.
    const clearButtonRef: RefObject<HTMLElement | null> = useRef<HTMLElement | null>(null);
    const clearHadFocusRef: RefObject<boolean> = useRef<boolean>(false);
    // Find is disabled when its settings explicitly disable it; an absent module keeps
    // the current behavior of rendering non-interactive controls.
    const findDisabled: boolean = !findModule || findModule.findSettings.enabled === false;

    const activateFind: () => void = useCallback((): void => {
        if (isOpen) {
            findInputRef.current?.focus();
            return;
        }
        focusOnOpenRef.current = true;
        setIsOpen(true);
    }, [isOpen]);

    useEffect(() => {
        if (isOpen && focusOnOpenRef.current) {
            findInputRef.current?.focus();
            focusOnOpenRef.current = false;
        }
    }, [isOpen]);

    useEffect(() => {
        const handleGridFindShortcut: (event: KeyboardEvent) => void = (event: KeyboardEvent): void => {
            const isFindShortcut: boolean = (event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f';
            const gridElement: HTMLElement | null = document.getElementById(gridId);
            if (isFindShortcut && findModule && gridElement?.contains(document.activeElement)) {
                event.preventDefault();
                activateFind();
            }
        };
        document.addEventListener('keydown', handleGridFindShortcut);
        return () => document.removeEventListener('keydown', handleGridFindShortcut);
    }, [gridId, findModule, activateFind]);

    useEffect(() => {
        setQuery(findModule?.query ?? '');
    }, [findModule?.query]);

    const handleChange: (event: React.ChangeEvent<HTMLInputElement>) => void = useCallback((
        event: React.ChangeEvent<HTMLInputElement>
    ): void => {
        const value: string = event.target.value;
        setQuery(value);
        findModule?.find(value);
    }, [findModule]);

    const clearFind: (close?: boolean) => void = useCallback((close: boolean = false): void => {
        setQuery('');
        findModule?.find('');
        if (close) {
            setIsOpen(false);
            requestAnimationFrame((): void => {
                const trigger: HTMLElement | null = document.getElementById(`${gridId}_findtrigger`);
                if (trigger instanceof HTMLButtonElement) {
                    trigger.focus();
                }
            });
        } else {
            findInputRef.current?.focus();
        }
    }, [findModule, gridId]);

    /**
     * Returns focus to the Find input when the clear control disappears while it
     * held focus, so the updated rendered-control order keeps a deterministic
     * focus position instead of leaving focus on a removed element.
     */
    useEffect(() => {
        if (query || !clearHadFocusRef.current) {
            return;
        }
        clearHadFocusRef.current = false;
        if (clearButtonRef.current && !clearButtonRef.current.isConnected) {
            findInputRef.current?.focus();
        }
    }, [query]);

    const handleKeyDown: (event: React.KeyboardEvent<HTMLInputElement>) => void = useCallback((
        event: React.KeyboardEvent<HTMLInputElement>
    ): void => {
        if (event.key === 'Enter') {
            event.preventDefault();
            event.stopPropagation();
            if (event.shiftKey) {
                findModule?.findPrevious();
            } else {
                findModule?.findNext();
            }
        } else if (event.key === 'Escape') {
            event.preventDefault();
            event.stopPropagation();
            clearFind(true);
        }
    }, [findModule, clearFind]);

    const onPreviousKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void = useCallback(
        (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
            if (event.key === 'Enter') {
                event.preventDefault();
                if (!event.repeat) {
                    findModule?.findPrevious();
                }
            }
        },
        [findModule]
    );

    const onNextKeyDown: (event: ReactKeyboardEvent<HTMLButtonElement>) => void = useCallback(
        (event: ReactKeyboardEvent<HTMLButtonElement>): void => {
            if (event.key === 'Enter') {
                event.preventDefault();
                if (!event.repeat) {
                    findModule?.findNext();
                }
            }
        },
        [findModule]
    );

    const position: number = findModule && findModule.activeMatchIndex >= 0 ? findModule.activeMatchIndex + 1 : 0;
    const count: number = findModule?.matches.length ?? 0;
    const status: string = query ? `${position} / ${count}` : '';
    const statusLabel: string = !query ? '' : count
        ? `${position} of ${count} ${localization?.getConstant(FIND_MATCHES_LABEL) ?? 'matches'}`
        : localization?.getConstant(FIND_NO_MATCHES_LABEL) ?? 'No matches';
    const focusClass: string = isFocused ? ` ${INPUT_FOCUS}` : '';
    const outlineClass: string = isOpen ? ` ${OUTLINE}` : '';
    const findButtonStyle: React.CSSProperties = { background: 'none', border: 'none' };
    const hiddenPlaceholderStyle: React.CSSProperties = {
        visibility: 'hidden',
        pointerEvents: 'none',
        display: 'inline-flex',
        alignItems: 'center',
        flexShrink: 0
    };
    const wrapperStyle: React.CSSProperties = {
        width: `${FIND_FIXED_WIDTH_PX}px`,
        maxWidth: `${FIND_FIXED_WIDTH_PX}px`,
        minWidth: `${FIND_FIXED_WIDTH_PX}px`
    };

    return (
        <div className={`${INPUT_GROUP} ${CONTROL} ${MEDIUM} ${GRID_FIND}${outlineClass}${focusClass}`} style={wrapperStyle}>
            {isOpen ? (
                <>
                    <Button
                        id={`${gridId}_findsearch`}
                        className={FIND_BUTTON}
                        style={findButtonStyle}
                        variant={Variant.Standard}
                        color={Color.Secondary}
                        aria-label={localization?.getConstant(SEARCH_BUTTON_LABEL) ?? 'Search'}
                        title={localization?.getConstant(SEARCH_BUTTON_LABEL) ?? 'Search'}
                        tabIndex={0}
                        disabled={findDisabled}
                        icon={<SearchIcon />}
                        onClick={activateFind}
                    />
                    <InputBase
                        ref={findInputRef}
                        id={`${gridId}_findbar`}
                        tabIndex={0}
                        aria-label={localization?.getConstant(FIND_INPUT_LABEL) ?? 'Find'}
                        placeholder={FIND_PLACEHOLDER}
                        value={query}
                        onChange={handleChange}
                        onKeyDown={handleKeyDown}
                        onFocus={() => setIsFocused(true)}
                        onBlur={() => setIsFocused(false)}
                        disabled={findDisabled}
                    />
                    {query ? (
                        <>
                            <Button
                                id={`${gridId}_findclear`}
                                className={FIND_BUTTON}
                                style={findButtonStyle}
                                variant={Variant.Standard}
                                color={Color.Secondary}
                                aria-label={localization?.getConstant('clear') ?? 'Clear'}
                                title={localization?.getConstant('clear') ?? 'Clear'}
                                tabIndex={0}
                                disabled={findDisabled}
                                icon={<CloseIcon />}
                                onFocus={(event: React.FocusEvent<HTMLButtonElement>): void => {
                                    clearHadFocusRef.current = true;
                                    clearButtonRef.current = event.currentTarget;
                                }}
                                onBlur={(): void => {
                                    clearHadFocusRef.current = false;
                                }}
                                onClick={() => clearFind()}
                            />
                            <span
                                className={FIND_STATUS}
                                role="status"
                                aria-live="polite"
                                aria-atomic="true"
                                aria-label={statusLabel}
                            >
                                {status}
                            </span>
                        </>
                    ) : (
                        <span aria-hidden="true" style={hiddenPlaceholderStyle} className={FIND_STATUS_SLOT}>
                            <span style={{ display: 'inline-block', width: '24px' }} aria-hidden="true" />
                            <span className={FIND_STATUS_SLOT + '-text'} aria-hidden="true" style={{ minWidth: '48px', textAlign: 'right' }}>
                                {'0 / 0'}
                            </span>
                        </span>
                    )}
                    <Button
                        id={`${gridId}_findprevious`}
                        className={FIND_BUTTON}
                        style={findButtonStyle}
                        variant={Variant.Standard}
                        color={Color.Secondary}
                        aria-label={localization?.getConstant(FIND_PREVIOUS_LABEL) ?? 'Previous match'}
                        title={localization?.getConstant(FIND_PREVIOUS_LABEL) ?? 'Previous match'}
                        tabIndex={0}
                        disabled={findDisabled || !query || count === 0}
                        icon={<ChevronLeftIcon />}
                        onKeyDown={onPreviousKeyDown}
                        onClick={() => findModule?.findPrevious()}
                    />
                    <Button
                        id={`${gridId}_findnext`}
                        className={FIND_BUTTON}
                        style={findButtonStyle}
                        variant={Variant.Standard}
                        color={Color.Secondary}
                        aria-label={localization?.getConstant(FIND_NEXT_LABEL) ?? 'Next match'}
                        title={localization?.getConstant(FIND_NEXT_LABEL) ?? 'Next match'}
                        tabIndex={0}
                        disabled={findDisabled || !query || count === 0}
                        icon={<ChevronRightIcon />}
                        onKeyDown={onNextKeyDown}
                        onClick={() => findModule?.findNext()}
                    />
                </>
            ) : (
                <Button
                    id={`${gridId}_findtrigger`}
                    className={FIND_BUTTON}
                    style={findButtonStyle}
                    variant={Variant.Standard}
                    color={Color.Secondary}
                    aria-label={localization?.getConstant(FIND_INPUT_LABEL) ?? 'Find'}
                    title={localization?.getConstant(FIND_INPUT_LABEL) ?? 'Find'}
                    tabIndex={0}
                    disabled={findDisabled}
                    icon={<SearchIcon />}
                    onClick={activateFind}
                />
            )}
        </div>
    );
};

const rearrangeToolbar: (toolbar: (string | ToolbarItemProps)[]) => (string | ToolbarItemProps)[] =
    (toolbar: (string | ToolbarItemProps)[]): (string | ToolbarItemProps)[] => {
        // Filter out Search, Find, ColumnChooser, and AdvancedFilter to move them to the right
        const withoutRightItems: (string | ToolbarItemProps)[] = toolbar.filter((item: string | ToolbarItemProps) => {
            if (typeof item === 'string') {
                return item !== 'Search' && item !== 'Find' && item !== 'ColumnChooser' && item !== 'AdvancedFilter';
            }
            return item.id !== 'Search' && item.text !== 'Search' &&
                   item.id !== 'Find' && item.text !== 'Find' &&
                   item.id !== 'ColumnChooser' && item.text !== 'ColumnChooser' &&
                   item.id !== 'AdvancedFilter' && item.text !== 'AdvancedFilter';
        });

        const columnChooserItem: string | ToolbarItemProps | undefined = toolbar.find((item: string | ToolbarItemProps) => {
            if (typeof item === 'string') {
                return item === 'ColumnChooser';
            }
            return item.id === 'ColumnChooser' || item.text === 'ColumnChooser';
        });

        const searchItem: string | ToolbarItemProps | undefined = toolbar.find((item: string | ToolbarItemProps) => {
            if (typeof item === 'string') {
                return item === 'Search';
            }
            return item.id === 'Search' || item.text === 'Search';
        });

        const findItem: string | ToolbarItemProps | undefined = toolbar.find((item: string | ToolbarItemProps) => {
            if (typeof item === 'string') {
                return item === 'Find';
            }
            return item.id === 'Find' || item.text === 'Find';
        });

        const advancedFilterItem: string | ToolbarItemProps | undefined = toolbar.find((item: string | ToolbarItemProps) => {
            if (typeof item === 'string') {
                return item === 'AdvancedFilter';
            }
            return item.id === 'AdvancedFilter' || item.text === 'AdvancedFilter';
        });

        // Add right-side items in order: ColumnChooser, Search, Find, then AdvancedFilter
        const rightItems: (string | ToolbarItemProps)[] = [];
        if (columnChooserItem !== undefined) {
            rightItems.push(columnChooserItem);
        }
        if (searchItem !== undefined) {
            rightItems.push(searchItem);
        }
        if (findItem !== undefined) {
            rightItems.push(findItem);
        }
        if (advancedFilterItem !== undefined) {
            rightItems.push(advancedFilterItem);
        }

        return rightItems.length > 0 ? [...withoutRightItems, ...rightItems] : toolbar;
    };

/**
 * Toolbar component for the grid
 *
 * @param {Object} props - Toolbar props
 * @param {Array} props.toolbar - Toolbar props
 * @param {string} props.gridId - Toolbar props
 * @param {string} props.className - Toolbar props
 * @param {ToolbarAPI} props.toolbarAPI - Toolbar props
 * @returns {Element} Toolbar component
 */
export const GridToolbar: React.FC<ToolbarConfig> = ({
    toolbar,
    gridId,
    className,
    toolbarAPI
}: {
    toolbar?: (string | ToolbarItemProps)[],
    gridId?: string,
    className?: string,
    toolbarAPI?: ToolbarAPI
}) => {
    toolbar = rearrangeToolbar(toolbar || []);
    const { serviceLocator, allowKeyboard, editSettings, openColumnChooser, adaptiveSettings,
        filterSettings, getColumns, selectionSettings, sortSettings, getAdvancedFilter,
        isInlineAdvancedFilterEnabled } =
        useGridComputedProvider();
    // When inline filtering and Advanced Filter are both enabled, disable only
    // the toolbar Advanced Filter action; this is independent of Builder visibility.
    const isInlineAdvancedFilterActive: boolean = isInlineAdvancedFilterEnabled?.() === true;
    const isAdvancedFilterActive: boolean = !isInlineAdvancedFilterActive
        && Boolean(getAdvancedFilter?.()?.rules?.length);
    const isAdaptive: boolean = !!adaptiveSettings?.enabled;
    const isAdaptiveVertical: boolean = !!adaptiveSettings?.enabled && adaptiveSettings?.rowRenderingMode === RowRenderingMode.Vertical;
    const [isSearchViewActive, setIsSearchViewActive] = useState<boolean>(false);
    const [isSortDialogOpen, setIsSortDialogOpen] = useState<boolean>(false);
    const [isFilterDialogOpen, setIsFilterDialogOpen] = useState<boolean>(false);
    // (relative to the grid root, the portal host).
    const [isOverflowMenuOpen, setIsOverflowMenuOpen] = useState<boolean>(false);
    const [overflowMenuPosition, setOverflowMenuPosition] = useState<{ top: number; left: number }>(
        { top: 0, left: 0 });
    // toolbar re-evaluates selection-dependent visibility (Edit/Delete).
    const [selectionVersion, setSelectionVersion] = useState<number>(0);
    if (isAdaptive) {
        const hiddenItems: string[] = adaptiveSettings?.hiddenToolbarItems ?? ['Update', 'Cancel'];
        toolbar = toolbar.filter((item: string | ToolbarItemProps) => {
            if (typeof item === 'string') {
                return !hiddenItems.includes(item);
            }
            const itemId: string = (item.id || '').replace(`${gridId}_`, '');
            return !hiddenItems.includes(itemId) && !hiddenItems.includes(item.text || '');
        });
    }
    const localization: IL10n = serviceLocator?.getService<IL10n>('localization');
    const modulesRef: React.RefObject<{
        editModule?: editModule,
        selectionModule?: SelectionModel,
        searchModule?: searchModule,
        findModule?: FindAPI,
        currentViewData?: Object[]
    }> = useRef<{
        editModule?: editModule,
        selectionModule?: SelectionModel,
        searchModule?: searchModule,
        findModule?: FindAPI,
        currentViewData?: Object[]
    }>({});

    const gridContext: MutableGridBase = useGridMutableProvider();
    const AdaptiveSortDialog: AdaptiveModuleType['AdaptiveSortDialog'] = gridContext?.adaptiveModule?.AdaptiveSortDialog;
    const AdaptiveFilterDialog: AdaptiveModuleType['AdaptiveFilterDialog'] = gridContext?.adaptiveModule?.AdaptiveFilterDialog;
    const {
        editModule,
        selectionModule,
        searchModule,
        findModule,
        currentViewData,
        sortModule,
        filterModule
    } = gridContext;

    // Update refs without causing re-renders
    modulesRef.current = { editModule, selectionModule, searchModule, findModule, currentViewData };

    //  Stable button click handler that never changes
    const handleButtonClick: (itemId: string, originalEvent?: React.MouseEvent) => void =
        useCallback((itemId: string, originalEvent?: React.MouseEvent) => {
            // Handle Column Chooser button click - access from computed context
            if (itemId === `${gridId}_columnchooser`) {
                openColumnChooser?.();
                return;
            }

            const args: ToolbarClickEvent = {
                item: { id: itemId },
                event: originalEvent?.nativeEvent,
                cancel: false
            };
            toolbarAPI.handleToolbarClick(args);
        }, [toolbarAPI.handleToolbarClick, gridId, openColumnChooser]); // Only depend on the stable function

    // Use disabledItems from the toolbar API for rendering
    const disabledItems: Set<string> = toolbarAPI.disabledItems;

    // Use constants for CSS classes in renderToolbarItems
    const searchWrapperClass: string = SEARCH_WRAPPER;
    const columnChooserId: string = `${gridId}_columnchooser`;
    const searchId: string = `${gridId}_search`;

    // Create handleSearchClick callback once per render pass (not per item)
    type SearchClickHandler = (args: React.MouseEvent<HTMLInputElement>) => void;
    const handleSearchClick: SearchClickHandler = useCallback((args: React.MouseEvent<HTMLInputElement>) => {
        handleButtonClick(searchId, args);
    }, [handleButtonClick, searchId]);

    // Create handleColumnChooserClick callback
    const handleColumnChooserClick: () => void = useCallback(() => {
        handleButtonClick(columnChooserId);
    }, [handleButtonClick, columnChooserId]);

    // Create handleAdvancedFilterClick callback
    const advancedFilterId: string = `${gridId}_advancedfilter`;
    const handleAdvancedFilterClick: () => void = useCallback(() => {
        handleButtonClick(advancedFilterId);
    }, [handleButtonClick, advancedFilterId]);

    // Create toolbar items only once based on configuration
    const renderToolbarItems: React.ReactElement<unknown, string | React.JSXElementConstructor<unknown>>[] = useMemo(() => {
        const items: React.ReactElement[] = [];

        toolbar.forEach((item: string | ToolbarItemProps, index: number) => {
            let itemConfig: ToolbarItemProps;

            if (typeof item === 'string') {
                // Predefined items
                switch (item) {
                case 'Add':
                    itemConfig = {
                        id: `${gridId}_add`,
                        title: localization?.getConstant('addButtonLabel'),
                        text: localization?.getConstant('addButtonLabel'),
                        icon: <PlusIcon key={`${gridId}_addicon`}/>,
                        disabled: disabledItems.has(`${gridId}_add`)
                    };
                    break;
                case 'Edit':
                    itemConfig = {
                        id: `${gridId}_edit`,
                        title: localization?.getConstant('editButtonLabel'),
                        text: localization?.getConstant('editButtonLabel'),
                        icon: <EditIcon key={`${gridId}_editicon`}/>,
                        disabled: disabledItems.has(`${gridId}_edit`)
                    };
                    break;
                case 'Update': {
                    const updateLabel: string = editSettings?.allowBatchSave === true
                        ? (editSettings?.batchSaveLabel ?? 'Save')
                        : (localization?.getConstant('updateButtonLabel') ?? 'Update');
                    itemConfig = {
                        id: `${gridId}_update`,
                        title: updateLabel,
                        text: updateLabel,
                        icon: <SaveIcon key={`${gridId}_updateicon`}/>,
                        disabled: disabledItems.has(`${gridId}_update`)
                    };
                    break;
                }
                case 'Delete':
                    itemConfig = {
                        id: `${gridId}_delete`,
                        title: localization?.getConstant('deleteButtonLabel'),
                        text: localization?.getConstant('deleteButtonLabel'),
                        icon: <TrashIcon key={`${gridId}_deleteicon`}/>,
                        disabled: disabledItems.has(`${gridId}_delete`)
                    };
                    break;
                case 'Cancel':
                    itemConfig = {
                        id: `${gridId}_cancel`,
                        title: localization?.getConstant('cancelButtonLabel'),
                        text: localization?.getConstant('cancelButtonLabel'),
                        icon: <CloseIcon key={`${gridId}_cancelicon`}/>,
                        disabled: disabledItems.has(`${gridId}_cancel`)
                    };
                    break;
                case 'Undo':
                    itemConfig = {
                        id: `${gridId}_undo`,
                        title: 'Undo',
                        text: 'Undo',
                        icon: <UndoIcon key={`${gridId}_undoicon`}/>,
                        disabled: disabledItems.has(`${gridId}_undo`)
                    };
                    break;
                case 'Redo':
                    itemConfig = {
                        id: `${gridId}_redo`,
                        title: 'Redo',
                        text: 'Redo',
                        icon: <RedoIcon key={`${gridId}_redoicon`}/>,
                        disabled: disabledItems.has(`${gridId}_redo`)
                    };
                    break;
                case 'Indent':
                case 'Outdent': {
                    const isIndent: boolean = item === 'Indent';
                    const treeId: string = `${gridId}_${isIndent ? 'indent' : 'outdent'}`;
                    itemConfig = {
                        id: treeId,
                        title: isIndent ? 'Indent' : 'Outdent',
                        text: isIndent ? 'Indent' : 'Outdent',
                        icon: isIndent ? <IncreaseIndentIcon key={`${treeId}icon`}/> : <DecreaseIndentIcon key={`${treeId}icon`}/>,
                        disabled: disabledItems.has(treeId)
                    };
                    break;
                }
                case 'Print':
                    itemConfig = {
                        id: `${gridId}_print`,
                        title: localization?.getConstant('printButtonLabel'),
                        text: localization?.getConstant('printButtonLabel'),
                        icon: <PrintIcon key={`${gridId}_printicon`}/>
                    };
                    break;
                case 'PdfExport':
                    itemConfig = {
                        id: `${gridId}_pdfexport`,
                        title: localization?.getConstant('pdfButtonLabel'),
                        text: localization?.getConstant('pdfButtonLabel'),
                        icon: <ExportPdfIcon key={`${gridId}_pdfexporticon`}/>
                    };
                    break;
                case 'ExcelExport':
                    itemConfig = {
                        id: `${gridId}_excelexport`,
                        title: localization?.getConstant('excelButtonLabel'),
                        text: localization?.getConstant('excelButtonLabel'),
                        icon: <ExportExcelIcon key={`${gridId}_excelexporticon`}/>
                    };
                    break;
                case 'CsvExport':
                    itemConfig = {
                        id: `${gridId}_csvexport`,
                        title: localization?.getConstant('csvButtonLabel'),
                        text: localization?.getConstant('csvButtonLabel'),
                        icon: <ExportCsvIcon key={`${gridId}_csvexporticon`}/>
                    };
                    break;
                case 'ColumnChooser':
                    items.push(<ToolbarSpacer key={`spacer-${index}`} />); // Add spacer before ColumnChooser
                    // Column Chooser needs custom rendering with suffix icon on the right
                    items.push(
                        <ToolbarItem key={`columnchooser-${index}`}>
                            <Button
                                id={columnChooserId}
                                variant={Variant.Standard}
                                color={Color.Secondary}
                                onClick={handleColumnChooserClick}
                                title={COLUMN_CHOOSER_TITLE}
                                disabled={disabledItems.has(columnChooserId)}
                                tabIndex={disabledItems.has(columnChooserId) ? -1 : 0}
                                icon={<ChevronDownFillIcon key={`${gridId}_columnchooserchevronicon`}/>}
                                iconPosition={Position.Right}
                            >
                                {isAdaptive ? '' : 'Columns'}
                            </Button>
                        </ToolbarItem>
                    );
                    return;
                case 'AdvancedFilter': {
                    // Add a spacer before AdvancedFilter only if no other right-side item has one already
                    const hasAnyRightItem: boolean = toolbar.some((item: string | ToolbarItemProps) => {
                        if (typeof item === 'string') {
                            return item === 'ColumnChooser' || item === 'Search' || item === 'Find';
                        }
                        return item.id === 'ColumnChooser' || item.text === 'ColumnChooser' ||
                               item.id === 'Search' || item.text === 'Search' ||
                               item.id === 'Find' || item.text === 'Find';
                    });
                    if (!hasAnyRightItem) {
                        items.push(<ToolbarSpacer key={`spacer-advanced-${index}`} />);
                    }
                    items.push(
                        <ToolbarItem key={`advancedfilter-${index}`}>
                            <Button
                                className="sf-grid-advanced-filter-toolbar-button"
                                id={advancedFilterId}
                                variant={Variant.Standard}
                                color={Color.Secondary}
                                onClick={handleAdvancedFilterClick}
                                title={localization?.getConstant('advancedFilterButtonLabel') ?? 'Filter'}
                                aria-label={localization?.getConstant('advancedFilterButtonLabel') ?? 'Filter'}
                                disabled={disabledItems.has(advancedFilterId) || isInlineAdvancedFilterActive}
                                tabIndex={(disabledItems.has(advancedFilterId) || isInlineAdvancedFilterActive) ? -1 : 0}
                                icon={isAdvancedFilterActive
                                    ? <FilterActiveIcon key={`${gridId}_advancedfiltericon`} color='#4285F4' />
                                    : <FilterIcon key={`${gridId}_advancedfiltericon`} />}
                            >
                                {localization?.getConstant('advancedFilterButtonLabel') ?? 'Filter'}
                            </Button>
                        </ToolbarItem>
                    );
                    return;
                }
                case 'Search': {
                    // Only add spacer if ColumnChooser is not present (otherwise spacer already added)
                    const hasColumnChooser: boolean = toolbar.some((item: string | ToolbarItemProps) => {
                        if (typeof item === 'string') {
                            return item === 'ColumnChooser';
                        }
                        return item.id === 'ColumnChooser' || item.text === 'ColumnChooser';
                    });
                    if (!hasColumnChooser) {
                        items.push(<ToolbarSpacer key={`spacer-${index}`} />);
                    }
                    if (isAdaptive) {
                        // view (Back icon + input) replaces the toolbar content on activation.
                        items.push(
                            <ToolbarItem key={`search-${index}`} className={searchWrapperClass}>
                                <Button
                                    id={searchId}
                                    variant={Variant.Standard}
                                    color={Color.Secondary}
                                    icon={<SearchIcon />}
                                    onClick={(): void => setIsSearchViewActive(true)}
                                    disabled={disabledItems.has(searchId)}
                                    title={localization?.getConstant('searchButtonLabel') ?? 'Search'}
                                    aria-label={localization?.getConstant('searchButtonLabel') ?? 'Search'}
                                />
                            </ToolbarItem>
                        );
                        return;
                    }
                    // Search functionality using InputBase component similar to FilterBar pattern
                    items.push(
                        <ToolbarItem key={`search-${index}`} className={searchWrapperClass}>
                            <SearchInputWrapper
                                gridId={gridId}
                                handleClick={handleSearchClick}
                                localization={localization}
                                searchModule={modulesRef.current.searchModule}
                                allowKeyboard={allowKeyboard}
                                disabled={disabledItems.has(searchId)}
                            />
                        </ToolbarItem>
                    );
                    return;
                }
                case 'Find': {
                    const hasColumnChooser: boolean = toolbar.some((toolbarItem: string | ToolbarItemProps) => {
                        if (typeof toolbarItem === 'string') {
                            return toolbarItem === 'ColumnChooser';
                        }
                        return toolbarItem.id === 'ColumnChooser' || toolbarItem.text === 'ColumnChooser';
                    });
                    const hasSearch: boolean = toolbar.some((toolbarItem: string | ToolbarItemProps) => {
                        if (typeof toolbarItem === 'string') {
                            return toolbarItem === 'Search';
                        }
                        return toolbarItem.id === 'Search' || toolbarItem.text === 'Search';
                    });
                    if (!hasColumnChooser && !hasSearch) {
                        items.push(<ToolbarSpacer key={`spacer-${index}`} />);
                    }
                    items.push(
                        <ToolbarItem key={`find-${index}`} className={searchWrapperClass}>
                            <FindInputWrapper
                                gridId={gridId}
                                localization={localization}
                                findModule={findModule}
                            />
                        </ToolbarItem>
                    );
                    return;
                }
                }
            } else {
                // For custom items, merge the existing config with the disabled state
                itemConfig = {
                    ...item,
                    disabled: disabledItems.has(item.id) || item.disabled
                };
            }

            // Keep an accessible name: title wins, then the suppressed text, so
            // custom items without an explicit title still expose their label.
            let accessibleName: string | undefined = itemConfig?.title;
            if (isAdaptive) {
                accessibleName = accessibleName || itemConfig.text;
                itemConfig.text = '';
            }

            // Create toolbar button
            items.push(
                <ToolbarItem key={itemConfig?.id}>
                    <Button
                        key={itemConfig.id + '_button'}
                        id={itemConfig.id}
                        variant={Variant.Standard}
                        color={Color.Secondary}
                        icon={itemConfig?.icon}
                        onClick={itemConfig?.onClick}
                        title={accessibleName}
                        aria-label={accessibleName}
                        disabled={itemConfig?.disabled}
                        tabIndex={itemConfig?.disabled ? -1 : 0}
                    >
                        {itemConfig?.text}
                    </Button>
                </ToolbarItem>
            );
        });

        return items;
    }, [toolbar, gridId, handleButtonClick, disabledItems, localization, isAdaptive, findModule,
        isInlineAdvancedFilterActive]); // Include disabledItems in dependencies

    // Only do initial refresh once when toolbar is ready
    useEffect(() => {
        if (toolbarAPI.isRendered) {
            // Single initial refresh after a short delay
            toolbarAPI.refreshToolbarItems();
        }
        return undefined;
    }, [toolbarAPI.isRendered, editSettings]); // Only depend on isRendered

    // Add event-based toolbar refresh to prevent reactive dependencies
    useEffect(() => {
        if (!toolbarAPI.isRendered) {
            return undefined;
        }

        // Create a custom event listener for toolbar refresh
        const handleToolbarRefresh: () => void = () => {
            toolbarAPI.refreshToolbarItems();
        };

        // Listen for selection changes via custom events instead of reactive dependencies
        const handleSelectionChange: () => void = () => {
            setTimeout(handleToolbarRefresh, 0);
            // Selection lives in refs on the selection module, so reading it
            if (isAdaptive) { setSelectionVersion((v: number) => v + 1); }
        };

        const handleEditStateChange: () => void = () => {
            setTimeout(handleToolbarRefresh, 0);
        };

        // Add event listeners to the grid element for state changes
        // Store reference to ensure proper cleanup (prevents memory leaks)
        const toolbarElement: HTMLElement | null = toolbarAPI.getToolbar();
        const gridElement: HTMLElement | null = toolbarElement?.closest(`.${GRID}`);
        gridElement?.addEventListener('selectionChanged', handleSelectionChange);
        gridElement?.addEventListener('editStateChanged', handleEditStateChange);
        gridElement?.addEventListener('toolbarRefresh', handleToolbarRefresh);

        return () => {
            gridElement?.removeEventListener('selectionChanged', handleSelectionChange);
            gridElement?.removeEventListener('editStateChanged', handleEditStateChange);
            gridElement?.removeEventListener('toolbarRefresh', handleToolbarRefresh);
        };
    }, [toolbarAPI.isRendered, toolbarAPI.refreshToolbarItems, gridId, isAdaptive]);

    // Memoized toolbar click handler using event delegation
    type ToolbarClickHandler = (args: React.MouseEvent<HTMLDivElement, MouseEvent>) => void;
    const handleToolbarClick: ToolbarClickHandler = useCallback((args: React.MouseEvent<HTMLDivElement, MouseEvent>) => {
        const buttonSelector: string = `.${TOOLBAR_ITEM} button`;
        const buttonElement: HTMLElement | null = (args.target as HTMLElement)?.closest(buttonSelector);
        if (buttonElement?.id) {
            handleButtonClick(buttonElement.id, args);
        }
    }, [handleButtonClick]);

    useEffect((): (() => void) => {
        if (!isOverflowMenuOpen) { return () => undefined; }
        const handleOutsideAction: (event: Event) => void = (event: Event): void => {
            const target: Element = event.target as Element;
            if (!target.closest?.('.sf-adaptive-overflow-menu, #' + `${gridId}_overflow`)) {
                setIsOverflowMenuOpen(false);
            }
        };
        document.addEventListener('click', handleOutsideAction, true);
        document.addEventListener('keydown', handleOutsideAction, true);
        return () => {
            document.removeEventListener('click', handleOutsideAction, true);
            document.removeEventListener('keydown', handleOutsideAction, true);
        };
    }, [isOverflowMenuOpen, gridId]);

    const handleToolbarMouseDown: (args: React.MouseEvent<HTMLDivElement, MouseEvent>) => void = useCallback((
        args: React.MouseEvent<HTMLDivElement, MouseEvent>
    ): void => {
        const buttonSelector: string = `.${TOOLBAR_ITEM} button`;
        const buttonElement: HTMLElement | null = (args.target as HTMLElement)?.closest(buttonSelector);
        if (buttonElement?.id === `${gridId}_undo` || buttonElement?.id === `${gridId}_redo`) {
            args.preventDefault();
        }
    }, [gridId]);

    // Keyboard activation handler: Enter/Space on a focused toolbar button invokes its click handler.
    // Required by `openspec/specs/toolbar/spec.md` Requirement: AccessibilityAndKeyboard / KeyboardActivation.
    const handleToolbarKeyDown: (args: React.KeyboardEvent<HTMLDivElement>) => void = useCallback((
        args: React.KeyboardEvent<HTMLDivElement>
    ): void => {
        if (args.key !== 'Enter' && args.key !== ' ') {
            return;
        }
        const buttonElement: HTMLElement | null = (args.target as HTMLElement)?.closest(`.${TOOLBAR_ITEM} button`);
        if (!buttonElement?.id || buttonElement.hasAttribute('disabled')) {
            return;
        }
        // Prevent Space from scrolling the page and Enter's default form-submit behavior.
        args.preventDefault();
        handleButtonClick(buttonElement.id);
    }, [handleButtonClick]);


    const allColumns: ColumnProps[] = useMemo(() => (getColumns?.() as ColumnProps[]) ?? [], [getColumns]);
    const sortableColumns: ColumnProps[] = useMemo(() => sortSettings?.enabled !== false ?
        allColumns.filter((column: ColumnProps): boolean =>
            column.allowSort !== false && !isNullOrUndefined(column.field)) : [], [allColumns, sortSettings]);
    const filterableColumns: ColumnProps[] = useMemo(() => filterSettings?.enabled !== false ?
        allColumns.filter((column: ColumnProps): boolean =>
            column.allowFilter !== false && !isNullOrUndefined(column.field)) : [], [allColumns, filterSettings]);

    const hasSortableColumns: boolean = sortableColumns.length > 0;
    const hasFilterableColumns: boolean = filterableColumns.length > 0;

    const hasSelectedRecords: boolean = useMemo(() => {
        const persistSelection: boolean = selectionSettings?.persistSelection ?? false;
        return persistSelection
            ? (selectionModule?.getPersistSelectedData?.().length ?? 0) > 0
            : (selectionModule?.selectedRowIndexes?.length ?? 0) > 0;
        // selectionModule identity changes on each render; read through a ref-safe dependency.
        // (selection state lives in refs inside the selection module).
    }, [selectionModule?.selectedRowIndexes?.length, selectionModule, selectionSettings?.persistSelection, selectionVersion]);

    /** Toolbar capability flags derived from enabled features. */
    const capability: {
        edit: boolean;
        delete: boolean;
        add: boolean;
        search: boolean;
        columnChooser: boolean;
        excelExport: boolean;
        csvExport: boolean;
        pdfExport: boolean;
        sort: boolean;
        filter: boolean;
    } = useMemo(() => ({
        edit: !!editSettings?.allowEdit,
        delete: !!editSettings?.allowDelete,
        add: !!editSettings?.allowAdd,
        search: toolbar.some((item: string | ToolbarItemProps): boolean =>
            typeof item === 'string' ? item === 'Search' : (item.id === 'Search' || item.text === 'Search')),
        columnChooser: toolbar.some((item: string | ToolbarItemProps): boolean =>
            typeof item === 'string' ? item === 'ColumnChooser' : (item.id === 'ColumnChooser' || item.text === 'ColumnChooser')),
        excelExport: toolbar.some((item: string | ToolbarItemProps): boolean =>
            typeof item === 'string' ? item === 'ExcelExport' : (item.id === 'ExcelExport' || item.text === 'ExcelExport')),
        csvExport: toolbar.some((item: string | ToolbarItemProps): boolean =>
            typeof item === 'string' ? item === 'CsvExport' : (item.id === 'CsvExport' || item.text === 'CsvExport')),
        pdfExport: toolbar.some((item: string | ToolbarItemProps): boolean =>
            typeof item === 'string' ? item === 'PdfExport' : (item.id === 'PdfExport' || item.text === 'PdfExport')),
        sort: hasSortableColumns,
        filter: hasFilterableColumns
    }), [toolbar, editSettings, hasSortableColumns, hasFilterableColumns]);


    /**
     * Icon-only toolbar item for an adaptive action.
     *
     * @param {string} key - Unique key for the adaptive toolbar item.
     * @param {JSX.Element} button - Button rendered inside the toolbar item.
     * @returns {JSX.Element} Toolbar item wrapping the adaptive action button.
     */
    const adaptiveItem: (key: string, button: JSX.Element) => JSX.Element =
        (key: string, button: JSX.Element): JSX.Element => <ToolbarItem key={key}>{button}</ToolbarItem>;

    const shouldShowAdaptiveActionButton: boolean = !isAdaptive || isAdaptiveVertical;
    const adaptiveFilterButton: JSX.Element | null = capability.filter && shouldShowAdaptiveActionButton ? (
        <Button
            id={`${gridId}_filter`}
            variant={Variant.Standard}
            color={Color.Secondary}
            icon={<FilterIcon />}
            onClick={(): void => setIsFilterDialogOpen(true)}
            disabled={disabledItems.has(`${gridId}_filter`)}
            title={localization?.getConstant('filterDialogTitle') ?? 'Filter'}
            aria-label={localization?.getConstant('filterDialogTitle') ?? 'Filter'}
        />
    ) : null;
    const adaptiveSortButton: JSX.Element | null = capability.sort && shouldShowAdaptiveActionButton ? (
        <Button
            id={`${gridId}_sort`}
            variant={Variant.Standard}
            color={Color.Secondary}
            icon={<SortAscendingListIcon />}
            onClick={(): void => setIsSortDialogOpen(true)}
            disabled={disabledItems.has(`${gridId}_sort`)}
            title={localization?.getConstant('sortDialogTitle') ?? 'Sort'}
            aria-label={localization?.getConstant('sortDialogTitle') ?? 'Sort'}
        />
    ) : null;
    const adaptiveAddButton: JSX.Element | null = capability.add ? (
        <Button
            id={`${gridId}_add`}
            variant={Variant.Standard}
            color={Color.Secondary}
            icon={<PlusIcon />}
            disabled={disabledItems.has(`${gridId}_add`)}
            title={localization?.getConstant('addButtonLabel') ?? 'Add'}
            aria-label={localization?.getConstant('addButtonLabel') ?? 'Add'}
        />
    ) : null;
    const adaptiveSearchButton: JSX.Element | null = capability.search ? (
        <Button
            id={searchId}
            variant={Variant.Standard}
            color={Color.Secondary}
            icon={<SearchIcon />}
            onClick={(): void => setIsSearchViewActive(true)}
            disabled={disabledItems.has(searchId)}
            title={localization?.getConstant('searchButtonLabel') ?? 'Search'}
            aria-label={localization?.getConstant('searchButtonLabel') ?? 'Search'}
        />
    ) : null;
    // right opens a dropdown with Columns (Column Chooser), Excel Export, and
    // PDF Export — each rendered only when the corresponding feature is enabled.
    // which would cut the dropdown off below the toolbar row.
    const adaptiveOverflowOpen: boolean = isAdaptive && isOverflowMenuOpen;
    const adaptiveOverflowMenu: JSX.Element | null = adaptiveOverflowOpen ? createPortal(
        <div className="sf-adaptive-overflow-menu" role="menu" style={{
            top: overflowMenuPosition.top,
            insetInlineStart: overflowMenuPosition.left
        }}>
            {capability.columnChooser ? (
                <div
                    key="overflow-columns"
                    className="sf-adaptive-overflow-item"
                    role="menuitem"
                    onClick={(): void => {
                        setIsOverflowMenuOpen(false);
                        handleColumnChooserClick();
                    }}
                >
                    <ColumnsIcon />
                    <span className="sf-adaptive-overflow-item-text">
                        {localization?.getConstant('columnChooser') ?? 'Columns'}
                    </span>
                </div>
            ) : null}
            {capability.excelExport ? (
                <div
                    key="overflow-excel"
                    className="sf-adaptive-overflow-item"
                    role="menuitem"
                    onClick={(): void => {
                        setIsOverflowMenuOpen(false);
                        handleButtonClick(`${gridId}_excelexport`);
                    }}
                >
                    <ExportExcelIcon />
                    <span className="sf-adaptive-overflow-item-text">
                        {localization?.getConstant('excelButtonLabel') ?? 'Excel Export'}
                    </span>
                </div>
            ) : null}
            {capability.csvExport ? (
                <div
                    key="overflow-csv"
                    className="sf-adaptive-overflow-item"
                    role="menuitem"
                    onClick={(): void => {
                        setIsOverflowMenuOpen(false);
                        handleButtonClick(`${gridId}_csvexport`);
                    }}
                >
                    <ExportCsvIcon />
                    <span className="sf-adaptive-overflow-item-text">
                        {localization?.getConstant('csvButtonLabel') ?? 'CSV Export'}
                    </span>
                </div>
            ) : null}
            {capability.pdfExport ? (
                <div
                    key="overflow-pdf"
                    className="sf-adaptive-overflow-item"
                    role="menuitem"
                    onClick={(): void => {
                        setIsOverflowMenuOpen(false);
                        handleButtonClick(`${gridId}_pdfexport`);
                    }}
                >
                    <ExportPdfIcon />
                    <span className="sf-adaptive-overflow-item-text">
                        {localization?.getConstant('pdfButtonLabel') ?? 'PDF Export'}
                    </span>
                </div>
            ) : null}
        </div>,
        document.body
    ) : null;
    const adaptiveOverflowButton: JSX.Element | null = isAdaptive &&
            (capability.columnChooser || capability.excelExport || capability.csvExport || capability.pdfExport) ? (
            <Button
                id={`${gridId}_overflow`}
                variant={Variant.Standard}
                color={Color.Secondary}
                icon={<MoreVerticalFilledIcon />}
                onClick={(event: React.MouseEvent<HTMLButtonElement>): void => {
                    // Position the portaled menu under the button, relative to the
                    // grid root (the portal host).
                    const btnRect: DOMRect = (event.currentTarget as HTMLButtonElement).getBoundingClientRect();
                    // Flip the menu above the button when there is no room below
                    // the button's right edge so it stays inside the viewport.
                    const roomBelow: number = window.innerHeight - btnRect.bottom;
                    const openAbove: boolean = roomBelow < OVERFLOW_MENU_HEIGHT;
                    setOverflowMenuPosition({
                        top: openAbove
                            ? Math.max(0, btnRect.top - OVERFLOW_MENU_HEIGHT)
                            : btnRect.bottom,
                        left: Math.max(0, btnRect.right - OVERFLOW_MENU_WIDTH)
                    });
                    setIsOverflowMenuOpen(!isOverflowMenuOpen);
                }}
                title={localization?.getConstant('moreOptionsLabel') ?? 'More options'}
                aria-label={localization?.getConstant('moreOptionsLabel') ?? 'More options'}
                aria-haspopup="menu"
                aria-expanded={isOverflowMenuOpen}
            />
        ) : null;
    const adaptiveEditButton: JSX.Element | null = capability.edit ? (
        <Button
            id={`${gridId}_edit`}
            variant={Variant.Standard}
            color={Color.Secondary}
            icon={<EditIcon />}
            disabled={disabledItems.has(`${gridId}_edit`)}
            title={localization?.getConstant('editButtonLabel') ?? 'Edit'}
            aria-label={localization?.getConstant('editButtonLabel') ?? 'Edit'}
        />
    ) : null;
    const adaptiveDeleteButton: JSX.Element | null = capability.delete ? (
        <Button
            id={`${gridId}_delete`}
            variant={Variant.Standard}
            color={Color.Secondary}
            icon={<TrashIcon />}
            disabled={disabledItems.has(`${gridId}_delete`)}
            title={localization?.getConstant('deleteButtonLabel') ?? 'Delete'}
            aria-label={localization?.getConstant('deleteButtonLabel') ?? 'Delete'}
        />
    ) : null;

    // Vertical selection mode), spacer, then Search and Column Chooser on the right.
    const adaptiveToolbarContent: JSX.Element | null = isAdaptive ? (<>
        {isSearchViewActive ? (<>
            <ToolbarItem key="adaptive-back">
                <Button
                    variant={Variant.Standard}
                    color={Color.Secondary}
                    icon={<ArrowLeftIcon />}
                    onClick={(): void => setIsSearchViewActive(false)}
                    aria-label={localization?.getConstant('back') ?? 'Back'}
                    title={localization?.getConstant('back') ?? 'Back'}
                />
            </ToolbarItem>
            <ToolbarItem key="adaptive-search-input" className={SEARCH_WRAPPER}>
                <SearchInputWrapper
                    gridId={gridId as string}
                    localization={localization}
                    searchModule={modulesRef.current.searchModule}
                    allowKeyboard={allowKeyboard}
                    disabled={disabledItems.has(searchId)}
                />
            </ToolbarItem>
        </>) : (<>
            {adaptiveFilterButton && adaptiveItem('adaptive-filter', adaptiveFilterButton)}
            {adaptiveSortButton && adaptiveItem('adaptive-sort', adaptiveSortButton)}
            {adaptiveAddButton && adaptiveItem('adaptive-add', adaptiveAddButton)}
            {isAdaptiveVertical && hasSelectedRecords && (<>
                {adaptiveEditButton && adaptiveItem('adaptive-edit', adaptiveEditButton)}
                {adaptiveDeleteButton && adaptiveItem('adaptive-delete', adaptiveDeleteButton)}
            </>)}
            <ToolbarSpacer key="adaptive-spacer" />
            {adaptiveSearchButton && adaptiveItem('adaptive-search', adaptiveSearchButton)}
            {adaptiveOverflowButton && adaptiveItem('adaptive-overflow', adaptiveOverflowButton)}
        </>)}
        {adaptiveOverflowMenu}
        {isSortDialogOpen && sortModule && AdaptiveSortDialog && (
            <AdaptiveSortDialog
                sortableColumns={sortableColumns}
                sortModule={sortModule}
                localization={localization}
                onClose={(): void => setIsSortDialogOpen(false)}
            />
        )}
        {filterModule && AdaptiveFilterDialog && (
            <AdaptiveFilterDialog
                isOpen={isFilterDialogOpen}
                filterableColumns={filterableColumns}
                filterModule={filterModule}
                localization={localization}
                onClose={(): void => setIsFilterDialogOpen(false)}
            />
        )}
    </>) : null;

    return (
        <Toolbar
            key={gridId + '_toolbar'}
            id={gridId + '_toolbar'}
            ref={toolbarAPI.toolbarRef}
            className={className}
            aria-label="Grid Toolbar"
            // Native Tab/Shift+Tab order is the specified traversal for toolbar and
            // Find controls; the Toolbar's roving-tabindex mode would remove all
            // but its first item from the tab order and break that sequence.
            keyboardNavigation={false}
            onMouseDown={handleToolbarMouseDown}
            onKeyDown={handleToolbarKeyDown}
            onClick={handleToolbarClick}
        >
            {adaptiveToolbarContent ?? renderToolbarItems}
        </Toolbar>
    );
};
