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
/** Font size and letter spacing (em) of a label: uppercase Unbounded, like the legends. */
export const LABEL_FONT = 11;
export const LABEL_TRACKING = 0.06;
/** Font size and letter spacing (em) of a box's legend. */
export const LEGEND_FONT = 10;
export const LEGEND_TRACKING = 0.08;
/** Horizontal padding around a box's legend, breaking the border line. */
export const LEGEND_PADDING = 4;
