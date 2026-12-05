import { ScrollView, StyleSheet } from 'react-native';
import Svg, { G, Polygon, Polyline, Rect, Text as SvgText } from 'react-native-svg';

import { colors, fonts, pagePadding } from '@/theme';

export type FlowNode = {
  key: string;
  title: string;
  /** A quieter line under the title ("5 states"); nodes of height 36 or less put it at their right end instead. */
  sub?: string;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Reached from outside the app (a link someone sent), not from another screen. */
  dashed?: boolean;
};
export type FlowEdge = {
  /** The corners of the line, in the chart's units. */
  points: [number, number][];
  label?: string;
  /** Where the label's middle sits. */
  labelAt?: [number, number];
  /** An arrowhead at the end (default). */
  arrow?: boolean;
};
/** A shaded stripe across the chart that names a group of nodes. */
export type FlowBand = { top: number; bottom: number; label: string; shaded?: boolean };

type Props = {
  nodes: FlowNode[];
  edges: FlowEdge[];
  bands: FlowBand[];
  /** The chart's size in its own units; it is drawn as wide as there is room, at least `minWidth`. */
  width: number;
  height: number;
  selected?: string | null;
  onSelect: (key: string) => void;
  /** Left of the bands' label and of the shaded stripes. */
  bandsFrom?: number;
};

const minWidth = 880;
const arrowSize = 7;

function arrowHead([from, to]: [[number, number], [number, number]]): string {
  const angle = Math.atan2(to[1] - from[1], to[0] - from[0]);
  const side = (turn: number): string => `${to[0] - arrowSize * Math.cos(angle + turn)},${to[1] - arrowSize * Math.sin(angle + turn)}`;
  return `${to[0]},${to[1]} ${side(0.45)} ${side(-0.45)}`;
}

/**
 * A flow chart of boxes and arrows, for the developer tools (the screen atlas's map): boxes in stripes by group, lines
 * with corners and labels, and the chosen box outlined in accent. Pressing a box chooses it. It scrolls sideways where
 * the window is narrower than the chart.
 */
export function FlowChart({ nodes, edges, bands, width, height, selected, onSelect, bandsFrom = 200 }: Props) {
  return (
    <ScrollView horizontal contentContainerStyle={styles.scroll}>
      <Svg viewBox={`0 0 ${width} ${height}`} style={{ width: '100%', minWidth, aspectRatio: width / height }}>
        {bands.map((band) => (
          <G key={band.label}>
            {band.shaded === false ? null : <Rect x={bandsFrom} y={band.top} width={width - bandsFrom - 10} height={band.bottom - band.top} rx={14} fill={colors.hoverFill} />}
            <SvgText x={width - 24} y={band.top + 20} textAnchor="end" fontSize={12} fontFamily={fonts.bodySemiBold} fill={colors.muted}>
              {band.label}
            </SvgText>
          </G>
        ))}
        {edges.map((edge, index) => {
          const last = edge.points.slice(-2) as [[number, number], [number, number]];
          return (
            <G key={index}>
              <Polyline points={edge.points.map((point) => point.join(',')).join(' ')} fill="none" stroke={colors.muted} strokeWidth={1.4} />
              {edge.arrow === false ? null : <Polygon points={arrowHead(last)} fill={colors.muted} />}
              {edge.label && edge.labelAt ? (
                <G>
                  <Rect x={edge.labelAt[0] - edge.label.length * 3.3 - 3} y={edge.labelAt[1] - 11} width={edge.label.length * 6.6 + 6} height={15} fill={colors.surface} />
                  <SvgText x={edge.labelAt[0]} y={edge.labelAt[1]} textAnchor="middle" fontSize={12} fontFamily={fonts.body} fill={colors.muted}>
                    {edge.label}
                  </SvgText>
                </G>
              ) : null}
            </G>
          );
        })}
        {nodes.map((node) => {
          const small = node.height <= 36;
          const chosen = node.key === selected;
          return (
            <G key={node.key} onPress={() => onSelect(node.key)}>
              <Rect
                x={node.x}
                y={node.y}
                width={node.width}
                height={node.height}
                rx={12}
                fill={colors.surface}
                stroke={chosen ? colors.accent : colors.borderStrong}
                strokeWidth={chosen ? 2.5 : 1.5}
                strokeDasharray={node.dashed ? '5 4' : undefined}
              />
              <SvgText x={node.x + 14} y={node.y + (small ? 23 : 20)} fontSize={14} fontFamily={fonts.bodySemiBold} fill={colors.text}>
                {node.title}
              </SvgText>
              {node.sub ? (
                <SvgText
                  x={small ? node.x + node.width - 12 : node.x + 14}
                  y={small ? node.y + 23 : node.y + 37}
                  textAnchor={small ? 'end' : 'start'}
                  fontSize={12}
                  fontFamily={fonts.body}
                  fill={colors.muted}
                >
                  {node.sub}
                </SvgText>
              ) : null}
            </G>
          );
        })}
      </Svg>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: pagePadding, flexGrow: 1 },
});
