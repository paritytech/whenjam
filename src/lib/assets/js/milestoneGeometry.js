/**
 * Geometry shared by the milestone chart's layout (at build time) and its drawing, in px at
 * the default 16px root size. The chart is drawn in rem, so it scales with the text.
 */

/** Icon size; an icon's layout node is exactly this big, so arrows end at the icon's edge. */
export const ICON = 20;
/** Space between an icon and its label. */
export const LABEL_GAP = 6;
/** Line height of a label, which may wrap onto several lines. */
export const LABEL_LINE = 13;
/** Where a box's legend starts, from the box's left border. */
export const LEGEND_LEFT = 8;
/** Horizontal padding around a box's legend, breaking the border line. */
export const LEGEND_PADDING = 4;
