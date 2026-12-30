/**
 * A thin React wrapper around one ECharts chart: create it on mount, give it the option,
 * follow the container's size, and clean up on unmount.
 */
import type { ECElementEvent, EChartsOption } from "echarts";
import { LineChart, ScatterChart } from "echarts/charts";
import { AxisPointerComponent, GridComponent, TooltipComponent } from "echarts/components";
import * as echarts from "echarts/core";
import { CanvasRenderer } from "echarts/renderers";
import { useEffect, useRef } from "react";

// Register only the parts we use, so the bundle does not include every chart type.
echarts.use([
  LineChart,
  ScatterChart,
  GridComponent,
  TooltipComponent,
  AxisPointerComponent,
  CanvasRenderer,
]);

interface EChartProps {
  option: EChartsOption;
  height: number;
  /** Called when the user clicks a data point (e.g. a speech marker). */
  onClick?: (event: ECElementEvent) => void;
  /** Text for screen readers, which cannot see the canvas. */
  ariaLabel: string;
}

export function EChart({ option, height, onClick, ariaLabel }: EChartProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.EChartsType | null>(null);

  // Create the chart once. This effect is declared first, so it runs before the others.
  useEffect(() => {
    const container = containerRef.current!;
    const chart = echarts.init(container);
    chartRef.current = chart;
    // Redraw when the container changes size (window resize, more timeline lanes).
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(container);
    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    // notMerge: replace the whole option, so removed series really disappear.
    chartRef.current?.setOption(option, { notMerge: true });
  }, [option]);

  useEffect(() => {
    const chart = chartRef.current;
    if (!chart || !onClick) {
      return;
    }
    chart.on("click", onClick);
    return () => {
      // On unmount the first effect has already disposed the chart, handlers included.
      if (!chart.isDisposed()) {
        chart.off("click", onClick);
      }
    };
  }, [onClick]);

  // overflow-hidden: ECharts places a tooltip at the finger first and moves it inside after that.
  // For that moment it stuck out, which widened the page on a phone and made it jump.
  return (
    <div
      ref={containerRef}
      className="overflow-hidden"
      style={{ height }}
      role="img"
      aria-label={ariaLabel}
    />
  );
}
