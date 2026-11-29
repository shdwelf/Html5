/** Source-qualified survey glyphs. They are draped, not placed at published heights. */
import * as THREE from "../vendor/three.module.min.js";
import { project, elevationAt, elevY } from "./socal-geo.js";
import { SURVEY_AGENCIES, makeSurveyRecord } from "./socal-survey-core.js";

export function buildSurveyMarkers(marks) {
  const root = new THREE.Group();
  root.name = "survey";
  const byPid = new Map();
  const pickables = [];
  for (const mark of marks) {
    const family = SURVEY_AGENCIES[mark.agencyFamily];
    const group = new THREE.Group();
    group.name = `survey-${mark.pid}`;
    const [x, z] = project(mark.lon, mark.lat);
    group.position.set(x, elevY(elevationAt(mark.lon, mark.lat)), z);
    // Deliberately oversized symbols; no random coordinate offsets, snapping to
    // GNIS summits, or false vertical agreement with the terrain shell.
    const vertices = family.shape === "triangle" ? 3 : family.shape === "square" ? 4 : 24;
    const head = new THREE.Mesh(
      new THREE.CylinderGeometry(0.145, 0.145, 0.045, vertices),
      new THREE.MeshStandardMaterial({ color: family.color, emissive: family.color, emissiveIntensity: 0.35, metalness: 0.5, roughness: 0.4 }),
    );
    head.position.y = 0.32;
    head.userData = { kind: "survey-mark", record: makeSurveyRecord(mark), surveyPid: mark.pid };
    const stem = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(0, 0.015, 0), new THREE.Vector3(0, 0.3, 0)]),
      new THREE.LineBasicMaterial({ color: family.color, transparent: true, opacity: 0.75 }),
    );
    group.add(stem, head);
    if (mark.condition !== "GOOD") {
      const r = 0.075;
      const cross = new THREE.LineSegments(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-r, 0.347, -r), new THREE.Vector3(r, 0.347, r),
          new THREE.Vector3(-r, 0.347, r), new THREE.Vector3(r, 0.347, -r),
        ]), new THREE.LineBasicMaterial({ color: "#250c15" }),
      );
      group.add(cross);
    }
    root.add(group);
    byPid.set(mark.pid, { mark, group, head });
    pickables.push(head);
  }
  return {
    root, byPid, pickables,
    setFiltered(pids) {
      for (const [pid, entry] of byPid) entry.group.visible = pids.has(pid);
    },
    get visibleMarks() {
      return root.visible ? [...byPid.values()].filter((entry) => entry.group.visible).map((entry) => entry.mark) : [];
    },
    rebuild() {
      for (const { mark, group } of byPid.values()) group.position.y = elevY(elevationAt(mark.lon, mark.lat));
    },
  };
}
