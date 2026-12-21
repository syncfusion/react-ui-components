# Changelog

## 35.1.37 (2026-12-17)

### TextBox

#### Features

- **Masked TextBox:** Added `mask` support to `TextBox` for formatted inputs like phone numbers, dates, and postal codes, with `promptChar`,`customCharacters`, and `autoClear` options.

#### Bug Fixes

- `#I897579` - Fixed an issue where the TextBox component's accessible name was set to "textbox" instead of using its label or `aria-label`.

### Slider

The Slider component allows users to select a single value or a range of values by dragging one or two handles along a track. It supports horizontal and vertical layouts, tick marks, a value tooltip, increment and decrement buttons, and limit zones, with full keyboard and screen reader support.

**Key features**

- **Single and Range Selection:** Pass a number to `value` or `defaultValue` for a single handle, or a two-item array for a range slider. Use `value` with `onChange` for controlled usage, or `defaultValue` for uncontrolled usage. The two handles of a range slider cannot cross each other.

- **Value Constraints:** Set `min`, `max`, and `step` to define the allowed values. A value snaps to the nearest step and stays within `min` and `max`.

- **Keyboard Support:** Arrow keys move the handle by one `step`. Page Up and Page Down move it by ten steps, and Home and End move it to `min` and `max`.

- **Tooltip:** `SliderTooltip` shows the current value beside the active handle. Use `opensOn` (`Auto`, `Focus`, `Hover`, or `Always`) to set when it opens, and `placement` (`Before` or `After`) to set its side. Customize the text with `format`, using `{value}` for a single handle or `{0}` and `{1}` for a range.

- **Ticks:** `SliderTicks` draws major ticks at `largeStep` and, with `smallTicks`, minor ticks at `smallStep`. Use `placement` (`Before`, `After`, or `Both`) to position the ticks and `format` to customize their labels. Ticks are visual only, so they do not change how the handle moves.

- **Vertical Orientation:** Set `orientation={Orientation.Vertical}` to lay out the slider from `min` at the bottom to `max` at the top. Arrow Up and Arrow Down change the value.

- **Increment and Decrement Buttons:** `SliderIncrementButton` and `SliderDecrementButton` move the value by one `step`. A button is disabled when pressing it would not change the value.

- **Limits:** `SliderLimits` with `SliderStartHandleLimit` and `SliderEndHandleLimit` restrict how far each handle can move, using `start` and `end` values. The permitted window is highlighted on the track.

- **Accessibility:** Handles use the `slider` role with `aria-valuemin`, `aria-valuemax`, `aria-valuenow`, `aria-valuetext`, and `aria-orientation`.

- **Composition API:** Build the slider from `<SliderTrack>`, `<SliderRange>`, `<SliderHandle>`, `<SliderTooltip>`, `<SliderTicks>`, `<SliderLimits>`, and the step buttons.

### ColorPicker

The ColorPicker component lets users choose a color from a color area, hue and opacity sliders, numeric and hex inputs, or a palette of preset colors. It opens as a popup from a trigger swatch or renders inline on the page.

**Key features**

- **Value and events:** Pass a color string to `value` for a controlled picker, or to `defaultValue` for an uncontrolled one. The `onChange` event provides the committed `value`, the `previousValue`, and the normalized `currentValue` with `hex` and `rgba`.

- **Picker and palette modes:** Set `mode` to `Picker` for the color area and sliders, or to `Palette` for the swatch grid. A palette-only composition starts in the palette view without setting `mode`. The mode switcher lets users change the view at run time.

- **Presets and recent colors:** `presets` takes labeled groups of colors and replaces the default 100-color palette. `columns` sets the number of tiles per row, and `recentColorsLimit` sets how many recent colors are kept. The recent colors group appears only when a `ColorPickerSwatchGroup` with `kind="recent"` is in the composition.

- **Numeric and hex input:** The channel inputs show RGB or HSV values, set with `inputFormat`. Users can switch the format at run time with the format select. The hexadecimal input works separately from the numeric channels.

- **Popup and inline display:** The popup opens from the trigger swatch and closes when the user applies or cancels the color. Control it with `open` and `onOpenChange`. Set `inline` to render the picker in place. In inline mode, every change commits immediately.

- **Keyboard and screen reader support:** The color area and sliders respond to arrow keys. Each control has an accessible name from the built-in strings, which can be translated through the Provider `locale`.

- **Disabled state:** A disabled color picker cannot be opened or changed.

- **Composition API:** Build the picker from these parts, all exported from the package:
  - **Trigger and panel:** `ColorPickerTrigger`, `ColorPickerTriggerSwatch`, and `ColorPickerPanel`.
  - **Views and mode:** `ColorPickerPickerView`, `ColorPickerPaletteView`, and `ColorPickerModeSwitcher`.
  - **Color area and sliders:** `ColorPickerArea`, `ColorPickerAreaThumb`, `ColorPickerHueSlider`, `ColorPickerAlphaSlider`, and `ColorPickerSliders`.
  - **Edit rows and inputs:** `ColorPickerEditRow`, `ColorPickerInputRow`, `ColorPickerInput`, `ColorPickerChannelHexInput`, and `ColorPickerFormatSelect`.
  - **Preview:** `ColorPickerPreview`, `ColorPickerPreviewCurrent`, and `ColorPickerPreviewPrevious`.
  - **Palette swatches:** `ColorPickerSwatchGroup` and `ColorPickerNoColorButton`.
  - **Footer:** `ColorPickerFooter`, `ColorPickerFooterControls`, `ColorPickerApplyButton`, and `ColorPickerCancelButton`.

## 35.1.37 (2026-09-29)

### FileUpload

The FileUpload component enables users to select and upload files or folders to a server with support for drag-and-drop, validation, chunk upload. It supports both single and multiple file, and exposes a flexible composition API for customizing the drop hint, file list, and action buttons.

Explore the demo <a href="https://react.syncfusion.com/file-upload" target="_blank" rel="noopener noreferrer">here</a>

**Key features**

- **Drag-and-drop:** Supports native drag-and-drop file selection and the optional use of an external element as the drop target through the `dropArea` ref.

- **File validation:** Built-in validation for accepted file types, minimum and maximum file size, minimum and maximum file count, and duplicate detection, surfaced through the `onValidationError` event.

- **Auto and manual upload:** Upload files immediately on selection with `autoUpload`, or queue them for manual upload via the provided `Upload` action.

- **Chunk upload:** Split large files into configurable chunk sizes for resilient, resumable uploads, with per-chunk pause, resume, and cancel controls.

- **Composition API:** Customize the UI with compound children — `<BrowseButton>`, `<DragHint>`, `<FileList>`, and `<Actions>` — to tailor the trigger, hint, list, and action buttons.

## 34.1.29 (2026-07-06)

### TextBox

**Features**

- **Helper Text Support:** The TextBox component supports a `helperText` prop, allowing to display descriptive or instructional text below the input field for improved user guidance and accessibility.
- This helper text support is also available for NumericTextBox and TextArea components, enabling consistent contextual messaging across all input fields.

### NumericTextBox

**Features**

- **Mouse Wheel Support:** The NumericTextBox component supports a `mouseWheel` prop, allowing users to increment or decrement the numeric value by scrolling within the focused input field for faster and more intuitive value adjustment.
- **Invert Mouse Wheel Support:** The NumericTextBox component supports an `invertMouseWheel` prop, allowing to reverse the default scroll direction so that scrolling down increments and scrolling up decrements the value.

## 33.2.3 (2026-04-21)

### TextBox

**Features**

- **Adornments Support:** The TextBox component supports `prefix` and `suffix` props, allowing to display custom icons or elements at the start and end of the input field for enhanced customization and usability.
- This adornment support is also available for NumericTextBox and TextArea components, enabling consistent UI customization across all input fields.

## 33.1.44 (2026-03-16)

### Form

Added support for field-level validation rules on `FormField`. Field-level rules now override form-level `rules` for the same field, enabling per-field custom validation and messages while remaining backward compatible.

**Features**

- **Field-level Rules:** Specify a `rules` prop on `FormField` to define validation specific to that field.
- **Override Behavior:** Field-level rules take precedence over form-level rules with identical rule names.
- **Custom Messages:** Field-level rules support custom error messages for more granular feedback.
- **Backward Compatible:** Existing form-level rules continue to function when no field-level rules are provided.

## 32.1.19 (2025-12-16)

### NumericTextBox

#### Breaking Changes

- The `currency` property is deprecated and has been replaced by `currencyCode` property in Provider. Use ISO 4217 codes (e.g., 'USD', 'EUR') via currencyCode for currency formatting.

## 31.1.17 (2025-09-05)

### Form

The Form component provides comprehensive form validation and state management functionality with built-in validation rules and field interaction tracking. It offers a powerful way to handle complex forms with real-time validation, error handling, and submission management.

Explore the demo <a href="https://react.syncfusion.com/form" target="_blank" rel="noopener noreferrer">here</a>

**Key features**

- **Built-in Validation Rules:** Comprehensive set of 15+ validation rules including required, email, URL, date, number, length constraints, ranges, and custom pattern matching.

- **Real-time Validation:** Support for immediate validation on field changes or validation on blur/submit.

- **State Management:** Complete form state tracking including field values, errors, touched/visited states, and modification tracking.

- **Custom Validation:** Support for custom validation functions with full access to field values for complex business logic validation.

- **Cross-field Validation:** EqualTo validation for comparing field values such as password confirmation fields.

- **Initial Values:** Support for pre-populated form fields with validation on initial load.

### NumericTextBox

#### Breaking Changes

- The `labelMode` property type has been changed from `FloatLabelType` to `LabelMode` for better type consistency across input components.

### TextArea

#### Breaking Changes

- The `labelMode` property type has been changed from `FloatLabelType` to `LabelMode` for better type consistency across input components.

### TextBox

#### Breaking Changes

- The `labelMode` property type has been changed from `FloatLabelType` to `LabelMode` for better type consistency across input components.

## 29.2.4 (2025-05-14)

### NumericTextBox

The NumericTextBox component provides a specialized input field for numeric values with validation, formatting, and increment/decrement capabilities. It offers precise control over numeric input with support for various number formats, validation rules, and user interaction patterns.

Explore the demo <a href="https://react.syncfusion.com/numeric-textbox" target="_blank" rel="noopener noreferrer">here</a>

**Key features**

- **Value constraints:** Set minimum and maximum allowed values to restrict user input within specific numeric ranges.

- **Step configuration:** Define increment/decrement step size for precise value adjustments using spin buttons or keyboard controls.

- **Spin buttons:** Optional increment and decrement buttons that allow users to adjust values without typing.

- **Number formatting:** Comprehensive formatting options including decimal places, currency symbols, and percentage formatting.
 
- **LabelMode** Implements floating label functionality with configurable behavior modes to enhance form usability.

- **Keyboard navigation:** Enhanced keyboard support for incrementing/decrementing values using arrow keys.

### TextArea

The TextArea component provides a multi-line text input field with enhanced functionality for collecting longer text content from users. It offers various customization options to adapt to different application requirements and design systems.

Explore the demo <a href="https://react.syncfusion.com/textarea" target="_blank" rel="noopener noreferrer">here</a>

**Key features**

- **Resizing options:** Supports multiple resize modes including Both, Horizontal, and Vertical to control how users can resize the input area.

- **LabelMode:** Implements floating label functionality with configurable behavior modes to enhance form usability.

- **Variants:** Offers multiple visual styles including Standard, Outlined, and Filled variants to match your application's design language.

- **Customizable dimensions:** Supports setting specific dimensions through rows and cols properties or through width styling.

- **Controlled and uncontrolled modes:** Supports both controlled mode (using the `value` prop) and uncontrolled mode (using the `defaultValue` prop) to accommodate different state management approaches.

### TextBox

The TextBox component provides a feature-rich input field for collecting user text input with enhanced styling options and validation states. It supports both controlled and uncontrolled input modes to fit various application requirements.

Explore the demo <a href="https://react.syncfusion.com/textbox" target="_blank" rel="noopener noreferrer">here</a>

**Key features**

- **Variants:** Offers multiple visual styles including Standard, Outlined, and Filled variants to match your application's design language.

- **Sizes:** Provides size options (Small and Medium) to control the component's dimensions for different UI contexts.

- **Color:** Supports different color schemes including Success, Warning, and Error to visually communicate validation states.

- **LabelMode:** Implements floating label functionality with configurable behavior modes to enhance form usability.

- **Prefix and suffix:** Supports adding custom icons at the beginning or end of the input field for enhanced visual cues.

- **Controlled and uncontrolled modes:** Supports both controlled mode (using the `value` prop) and uncontrolled mode (using the `defaultValue` prop) to accommodate different state management approaches.
