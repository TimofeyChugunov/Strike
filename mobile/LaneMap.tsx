import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import {
  availability,
  capacity,
  lanes,
  type Booking,
  type Slot,
} from "./booking";

function Mark({ status }: { status: string }) {
  const color =
    status === "selected" ? "#252018" : status ? "#737983" : "#ad5100";
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24" fill="none">
      {status === "selected" ? (
        <Path
          d="M4 12l5 5L20 6"
          stroke={color}
          strokeWidth={2.6}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : status === "Занято" ? (
        <>
          <Rect
            x={5}
            y={10}
            width={14}
            height={11}
            rx={3}
            stroke={color}
            strokeWidth={2}
          />
          <Path
            d="M8 10V7a4 4 0 018 0v3M12 14v3"
            stroke={color}
            strokeWidth={2}
          />
        </>
      ) : status ? (
        <Path d="M6 12h12" stroke={color} strokeWidth={2} />
      ) : (
        [
          [5, 5],
          [12, 5],
          [19, 5],
          [8.5, 11],
          [15.5, 11],
          [12, 17],
        ].map(([x, y]) => <Circle key={x} cx={x} cy={y} r={2} fill={color} />)
      )}
    </Svg>
  );
}
type Props = {
  level: number;
  slot: Slot;
  tickets: Booking[];
  lane: number;
  select: (n: number) => void;
};
export function LaneMap({ level, slot, tickets, lane, select }: Props) {
  return (
    <View style={{ gap: 16 }}>
      {(level === 1 ? [4, 6] : [6]).map((limit) => {
        const group = lanes(level).filter((n) => capacity(n) === limit);
        const places = group.map((n) => ({
          n,
          reason: availability(n, slot, tickets),
        }));
        return (
          <View key={limit} style={{ gap: 8 }}>
            <View style={s.row}>
              <Text style={s.caption}>До {limit} гостей</Text>
              <Text style={s.note}>
                {slot.guests > limit
                  ? "Мало мест"
                  : "Свободно " +
                    places.filter((p) => !p.reason).length +
                    " из " +
                    places.length}
              </Text>
            </View>
            <View style={s.row}>
              {places.map(({ n, reason }) => {
                const active = lane === n;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    accessibilityLabel={
                      "Дорожка №" +
                      n +
                      ", " +
                      (reason || "до " + limit + " гостей")
                    }
                    accessibilityState={{
                      disabled: !!reason,
                      selected: active,
                    }}
                    disabled={!!reason}
                    onPress={() => select(n)}
                    style={({ pressed }) => [
                      s.track,
                      reason ? s.blocked : active ? s.chosen : s.open,
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Mark status={reason || (active ? "selected" : "")} />
                    <View
                      style={[
                        s.rails,
                        {
                          borderColor: reason
                            ? "#dadce0"
                            : active
                              ? "#c67600"
                              : "#f2cd96",
                        },
                      ]}
                    />
                    <Text style={[s.num, !!reason && { color: "#686e77" }]}>
                      {n}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        );
      })}
      <View style={[s.row, { justifyContent: "center", gap: 15 }]}>
        {["Свободно", "Занято", "Выбрано"].map((title, i) => (
          <View key={title} style={s.row}>
            <View style={[s.dot, [s.open, s.blocked, s.chosen][i]]} />
            <Text style={s.note}>{title}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 4,
  },
  caption: { fontSize: 16, fontWeight: "700", color: "#22282b" },
  note: { fontSize: 13, color: "#535860" },
  track: {
    height: 106,
    flex: 1,
    borderRadius: 7,
    borderWidth: 1,
    alignItems: "center",
    paddingVertical: 8,
    gap: 5,
  },
  open: { backgroundColor: "#fff7ea", borderColor: "#edac58" },
  blocked: { backgroundColor: "#eff0f2", borderColor: "#e4e6e9" },
  chosen: { backgroundColor: "#ff9e00", borderColor: "#ed8f00" },
  rails: { flex: 1, width: "70%", borderLeftWidth: 1, borderRightWidth: 1 },
  num: { fontSize: 17, fontWeight: "700", color: "#20252a" },
  dot: { width: 13, height: 13, borderWidth: 1, borderRadius: 3 },
});
