export const DEPARTMENTS = {
  '12101': 'Computer Science',
  '12106': 'Software Engineering',
  '12107': 'Cybersecurity',
};

export const LEVELS = ['100L', '200L', '300L', '400L'];

export const ALL_COHORTS = Object.keys(DEPARTMENTS).flatMap((department) =>
  LEVELS.map((level) => ({ department, level }))
);

export const cohortLabel = (c) => `${c.department} ${DEPARTMENTS[c.department] || ''} • ${c.level}`.trim();
export const sameCohort = (a, b) => !!a && !!b && a.department === b.department && a.level === b.level;
