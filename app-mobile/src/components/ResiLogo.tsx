import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { G, Path, Line } from 'react-native-svg';

interface ResiLogoProps {
  width?: number;
  height?: number;
  color?: string;
}

export default function ResiLogo({ width = 70, height = 70, color = '#ffffff' }: ResiLogoProps) {
  return (
    <View style={[styles.container, { width, height }]}>
      <Svg width={width} height={height} viewBox="0 0 512 512">
        <G
          stroke={color}
          strokeWidth="20"
          strokeLinecap="round"
          strokeLinejoin="round"
          fill="none"
        >
          {/* Top face */}
          <Path d="M 256 120 L 380 180 L 256 240 L 132 180 Z" />

          {/* Left face */}
          <Path d="M 132 180 L 132 300 L 256 360 L 256 240 Z" />

          {/* Right face */}
          <Path d="M 256 240 L 256 360 L 380 300 L 380 180 Z" />

          {/* Center vertical lines for depth */}
          <Line x1="256" y1="120" x2="256" y2="240" />
          <Line x1="256" y1="240" x2="256" y2="360" />

          {/* Horizontal connections */}
          <Line x1="132" y1="180" x2="256" y2="120" />
          <Line x1="256" y1="120" x2="380" y2="180" />
        </G>
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
  },
});
