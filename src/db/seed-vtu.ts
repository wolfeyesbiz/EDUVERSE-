import { sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  concepts,
  learningResources,
  prerequisites,
  questions,
  subjects,
  type QuestionOption,
} from './schema.ts';

interface SubjectSeed {
  code: string;
  name: string;
  description: string;
  semester: number;
  academicYear: number;
  scheme: string;
  educationLevel: string;
  credits: number;
  examYearsCovered: string;
}

interface ConceptSeed {
  slug: string;
  subjectCode: string;
  conceptName: string;
  moduleNumber: number;
  description: string;
  difficultyLevel: 'foundational' | 'intermediate' | 'advanced';
  learningObjectives: string[];
  keyFormula: string;
  refresherSummary: string;
  orderIndex: number;
}

interface PrerequisiteSeed {
  conceptSlug: string;
  prerequisiteSlug: string;
  relationship: 'requires' | 'builds_on' | 'core_foundation';
  weight: number;
}

interface QuestionSeed {
  slug: string;
  conceptSlug: string;
  questionType: 'diagnostic' | 'reassessment' | 'practice';
  vtuExamCycle: string;
  prompt: string;
  codeOrFormula?: string;
  options: QuestionOption[];
  explanation: string;
  difficulty: number;
}

interface ResourceSeed {
  slug: string;
  conceptSlug: string;
  title: string;
  resourceType: 'youtube' | 'notes';
  youtubeVideoId?: string;
  url: string;
  durationMinutes: number;
  provider: string;
  summary: string;
}

const VTU_SUBJECTS: SubjectSeed[] = [
  {
    code: 'BMATS101',
    name: 'Mathematics-I for CSE Stream',
    description:
      'Differential calculus, modular arithmetic, and linear algebra foundations required across computer science, probability, and machine learning.',
    semester: 1,
    academicYear: 1,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 4,
    examYearsCovered: '2022, 2023, 2024, 2025, 2026',
  },
  {
    code: 'BMATS201',
    name: 'Mathematics-II for CSE Stream',
    description:
      'Vector calculus, higher-order differential equations, and numerical root-finding methods used in optimization and scientific computing.',
    semester: 2,
    academicYear: 1,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 4,
    examYearsCovered: '2022, 2023, 2024, 2025, 2026',
  },
  {
    code: 'BCS301',
    name: 'Mathematics for Computer Science',
    description:
      'Probability distributions, Bayes inference, and Markov chains bridging first-year calculus and upper-semester AI/ML courses.',
    semester: 3,
    academicYear: 2,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 4,
    examYearsCovered: '2023, 2024, 2025, 2026',
  },
  {
    code: 'BCS304',
    name: 'Data Structures and Applications',
    description:
      'Linear and non-linear structures including stacks, recursion trees, binary search trees, and graph traversals.',
    semester: 3,
    academicYear: 2,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 3,
    examYearsCovered: '2023, 2024, 2025, 2026',
  },
  {
    code: 'BCS401',
    name: 'Analysis & Design of Algorithms',
    description:
      'Asymptotic analysis, recurrence relations, greedy paradigms, and dynamic programming for efficient problem solving.',
    semester: 4,
    academicYear: 2,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 3,
    examYearsCovered: '2023, 2024, 2025, 2026',
  },
  {
    code: 'BCS403',
    name: 'Database Management Systems',
    description:
      'ER modeling, relational algebra, SQL query design, and normalization theory up to BCNF.',
    semester: 4,
    academicYear: 2,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 4,
    examYearsCovered: '2023, 2024, 2025, 2026',
  },
  {
    code: 'BCS503',
    name: 'Theory of Computation',
    description:
      'Deterministic and non-deterministic automata, context-free grammars, pushdown automata, and Turing decidability.',
    semester: 5,
    academicYear: 3,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 4,
    examYearsCovered: '2023, 2024, 2025, 2026',
  },
  {
    code: 'BCS602',
    name: 'Machine Learning',
    description:
      'Gradient-based optimization, probabilistic classifiers, decision trees, and neural network backpropagation.',
    semester: 6,
    academicYear: 3,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 4,
    examYearsCovered: '2024, 2025, 2026',
  },
  {
    code: 'BCS703',
    name: 'Cryptography & Network Security',
    description:
      'Symmetric block ciphers, RSA public-key number theory, digital signatures, and TLS authentication protocols.',
    semester: 7,
    academicYear: 4,
    scheme: '2022-2026',
    educationLevel: 'B.E. CSE (VTU)',
    credits: 4,
    examYearsCovered: '2022, 2023, 2024, 2025, 2026',
  },
];

const VTU_CONCEPTS: ConceptSeed[] = [
  // BMATS101
  {
    slug: 'bmats101-rank-echelon',
    subjectCode: 'BMATS101',
    conceptName: 'Matrix Rank & Row Echelon Form',
    moduleNumber: 4,
    description: 'Reducing matrices via elementary row operations to determine rank and linear system consistency.',
    difficultyLevel: 'foundational',
    learningObjectives: [
      'Apply Gaussian elimination to reach row echelon form',
      'Compare rank(A) vs rank([A|B]) for consistency',
      'Identify trivial and infinitely many solutions',
    ],
    keyFormula: 'Consistent iff rank(A) = rank([A | B])',
    refresherSummary:
      'A linear system AX = B is consistent only when the coefficient matrix rank equals the augmented matrix rank. Count non-zero rows after clean row reduction.',
    orderIndex: 1,
  },
  {
    slug: 'bmats101-eigenvalues',
    subjectCode: 'BMATS101',
    conceptName: 'Eigenvalues & Cayley-Hamilton',
    moduleNumber: 5,
    description: 'Characteristic equations, spectral decomposition, and matrix powers via Cayley-Hamilton theorem.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Solve det(A - λI) = 0 for characteristic roots',
      'Verify trace = sum(λ) and det(A) = prod(λ)',
      'Compute A^-1 using the characteristic polynomial',
    ],
    keyFormula: 'det(A - λI) = 0  |  tr(A) = Σλᵢ',
    refresherSummary:
      'Every square matrix satisfies its own characteristic equation. Use trace and determinant invariants to check eigenvalue computations rapidly.',
    orderIndex: 2,
  },
  {
    slug: 'bmats101-taylor-series',
    subjectCode: 'BMATS101',
    conceptName: 'Taylor & Maclaurin Expansions',
    moduleNumber: 2,
    description: 'Local polynomial approximation of smooth functions and remainder error estimation.',
    difficultyLevel: 'foundational',
    learningObjectives: [
      'Expand f(x) around x = a using higher derivatives',
      'Approximate non-linear terms in numerical algorithms',
    ],
    keyFormula: 'f(x) = Σ f⁽ⁿ⁾(a)(x - a)ⁿ / n!',
    refresherSummary:
      'Taylor series turn complex transcendental functions into polynomial sums. First- and second-order terms govern gradient descent convergence.',
    orderIndex: 3,
  },
  {
    slug: 'bmats101-modular-arithmetic',
    subjectCode: 'BMATS101',
    conceptName: 'Modular Arithmetic & Fermat Theorem',
    moduleNumber: 3,
    description: 'Congruence classes, Euclidean GCD, modular inverses, and Euler/Fermat exponentiation.',
    difficultyLevel: 'foundational',
    learningObjectives: [
      'Compute multiplicative inverse using Extended Euclid',
      'Simplify large modular powers via a^(p-1) ≡ 1 (mod p)',
    ],
    keyFormula: 'a^(p-1) ≡ 1 (mod p)  for prime p ∤ a',
    refresherSummary:
      'A modular inverse a⁻¹ mod m exists if and only if gcd(a, m) = 1. Fermat’s and Euler’s theorems reduce massive exponents modulo prime or totient values.',
    orderIndex: 4,
  },

  // BMATS201
  {
    slug: 'bmats201-vector-fields',
    subjectCode: 'BMATS201',
    conceptName: 'Gradient, Divergence & Curl',
    moduleNumber: 1,
    description: 'Directional derivatives, irrotational vector fields, and solenoidal flux behavior.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Compute ∇φ for steepest ascent direction',
      'Test solenoidal (∇·F = 0) and irrotational (∇×F = 0) fields',
    ],
    keyFormula: '∇φ = (∂φ/∂x)i + (∂φ/∂y)j + (∂φ/∂z)k',
    refresherSummary:
      'The gradient points in the direction of maximum rate of increase of a scalar field—the geometric engine behind gradient descent optimization.',
    orderIndex: 1,
  },
  {
    slug: 'bmats201-numerical-roots',
    subjectCode: 'BMATS201',
    conceptName: 'Newton-Raphson & Quadrature',
    moduleNumber: 4,
    description: 'Quadratic root convergence and Simpson numerical integration rules.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Apply x_{n+1} = x_n - f(x_n)/f\'(x_n)',
      'Evaluate definite integrals via Simpson 1/3 rule',
    ],
    keyFormula: 'xₙ₊₁ = xₙ - f(xₙ) / f\'(xₙ)',
    refresherSummary:
      'Newton-Raphson uses local linear Taylor tangents to converge quadratically near simple roots, failing if the derivative approaches zero.',
    orderIndex: 2,
  },

  // BCS301
  {
    slug: 'bcs301-probability-bayes',
    subjectCode: 'BCS301',
    conceptName: 'Conditional Probability & Bayes Rule',
    moduleNumber: 1,
    description: 'Posterior belief updating using prior probabilities and likelihood ratios.',
    difficultyLevel: 'foundational',
    learningObjectives: [
      'Distinguish P(A|B) from P(B|A)',
      'Apply total probability theorem in denominator',
    ],
    keyFormula: 'P(H|E) = P(E|H)P(H) / Σ P(E|Hᵢ)P(Hᵢ)',
    refresherSummary:
      'Always expand the evidence probability P(E) across all mutually exclusive hypotheses before dividing.',
    orderIndex: 1,
  },
  {
    slug: 'bcs301-random-variables',
    subjectCode: 'BCS301',
    conceptName: 'Binomial, Poisson & Normal Distributions',
    moduleNumber: 2,
    description: 'Discrete and continuous probability mass/density functions, expectation, and variance.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Select Poisson vs Binomial by rare-event criteria',
      'Standardize normal variates with Z = (X - μ)/σ',
    ],
    keyFormula: 'P(X=k) = e⁻λ λᵏ / k!  |  Z = (X - μ)/σ',
    refresherSummary:
      'Poisson approximates Binomial when n is large and p is small (λ = np). Normal distributions standardize to Z-scores for tail probability lookup.',
    orderIndex: 2,
  },
  {
    slug: 'bcs301-markov-chains',
    subjectCode: 'BCS301',
    conceptName: 'Markov Chains & Steady-State Vectors',
    moduleNumber: 4,
    description: 'Stochastic transition matrices, Chapman-Kolmogorov steps, and stationary distributions.',
    difficultyLevel: 'advanced',
    learningObjectives: [
      'Verify row-stochastic transition matrices',
      'Solve πP = π with Σπᵢ = 1 for steady state',
    ],
    keyFormula: 'πP = π  subject to  Σ πᵢ = 1',
    refresherSummary:
      'Each row of a Markov transition matrix must sum to 1. Steady-state probabilities correspond to the left eigenvector with eigenvalue λ = 1.',
    orderIndex: 3,
  },

  // BCS304
  {
    slug: 'bcs304-stacks-queues',
    subjectCode: 'BCS304',
    conceptName: 'Stacks, Postfix & Circular Queues',
    moduleNumber: 2,
    description: 'LIFO expression evaluation and modulo wrap-around queue indexing.',
    difficultyLevel: 'foundational',
    learningObjectives: [
      'Convert infix expressions to postfix respecting operator precedence',
      'Detect circular queue full condition using (rear + 1) % N === front',
    ],
    keyFormula: 'next = (rear + 1) % MAX_SIZE',
    refresherSummary:
      'Circular queues eliminate false overflow by wrapping indices modulo capacity, reserving one slot or tracking count to separate full from empty.',
    orderIndex: 1,
  },
  {
    slug: 'bcs304-recursion-trees',
    subjectCode: 'BCS304',
    conceptName: 'Recursion & Binary Search Trees',
    moduleNumber: 3,
    description: 'Call-stack unwinding, BST ordering invariant, and inorder/preorder/postorder traversals.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Identify base cases and stack depth of recursive calls',
      'Verify BST property across entire subtrees, not just immediate children',
    ],
    keyFormula: 'Inorder(BST) → strictly sorted ascending sequence',
    refresherSummary:
      'Every node in the left subtree must be strictly smaller than the root—not just the immediate left child. Inorder traversal yields sorted order.',
    orderIndex: 2,
  },
  {
    slug: 'bcs304-graphs-traversal',
    subjectCode: 'BCS304',
    conceptName: 'Graph Representations, BFS & DFS',
    moduleNumber: 4,
    description: 'Adjacency lists vs matrices, breadth-first shortest hops, and depth-first cycle detection.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Compare O(V + E) adjacency list vs O(V²) matrix traversal',
      'Choose BFS for unweighted shortest paths and DFS for topological/cycle checks',
    ],
    keyFormula: 'Time(BFS/DFS on Adj List) = O(V + E)',
    refresherSummary:
      'BFS explores level-by-level using a FIFO queue, guaranteeing minimum edge hops. DFS uses recursion/stack to explore deep paths and back-edges.',
    orderIndex: 3,
  },

  // BCS401
  {
    slug: 'bcs401-asymptotic-recurrences',
    subjectCode: 'BCS401',
    conceptName: 'Asymptotics & Master Theorem',
    moduleNumber: 1,
    description: 'Big-O/Theta bounds and solving divide-and-conquer recurrences T(n) = aT(n/b) + f(n).',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Compare n^(log_b a) against f(n) in Master Theorem cases',
      'Trace recursion tree levels to derive tight Θ bounds',
    ],
    keyFormula: 'T(n) = aT(n/b) + Θ(nᵈ) → compare d vs log_b(a)',
    refresherSummary:
      'In T(n) = aT(n/b) + f(n), compare the leaf work exponent log_b(a) with the root split work f(n). Equal exponents add a log n factor.',
    orderIndex: 1,
  },
  {
    slug: 'bcs401-greedy-graphs',
    subjectCode: 'BCS401',
    conceptName: 'Greedy Paradigm: Dijkstra & Kruskal',
    moduleNumber: 3,
    description: 'Minimum spanning trees with Union-Find and single-source shortest paths on non-negative weights.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Explain why Dijkstra fails with negative edge weights',
      'Detect cycles during Kruskal MST using Disjoint Set Union',
    ],
    keyFormula: 'Relax(u, v): d[v] = min(d[v], d[u] + w(u, v))',
    refresherSummary:
      'Dijkstra greedily locks the closest unvisited vertex assuming future path extensions never decrease distance—which breaks if negative edges exist.',
    orderIndex: 2,
  },
  {
    slug: 'bcs401-dynamic-programming',
    subjectCode: 'BCS401',
    conceptName: 'Dynamic Programming & Memoization',
    moduleNumber: 4,
    description: 'Optimal substructure, overlapping subproblems, 0/1 Knapsack, and Floyd-Warshall recurrences.',
    difficultyLevel: 'advanced',
    learningObjectives: [
      'Identify overlapping recursion subtrees before tabulating',
      'Write bottom-up state transitions for 0/1 Knapsack',
    ],
    keyFormula: 'dp[i][w] = max(dp[i-1][w], val[i] + dp[i-1][w - wt[i]])',
    refresherSummary:
      'Dynamic programming avoids exponential recomputation in recursion trees by caching subproblem states in a table ordered by dependency.',
    orderIndex: 3,
  },

  // BCS403
  {
    slug: 'bcs403-er-relational',
    subjectCode: 'BCS403',
    conceptName: 'ER Modeling & Relational Algebra',
    moduleNumber: 2,
    description: 'Mapping cardinalities, weak entities, and relational operators (σ, π, ⋈).',
    difficultyLevel: 'foundational',
    learningObjectives: [
      'Convert 1:N and M:N relationships into foreign-key tables',
      'Sequence selection (σ) before joins for query efficiency',
    ],
    keyFormula: 'π_cols(σ_condition(R ⋈ S))',
    refresherSummary:
      'Many-to-many (M:N) ER relationships always require a junction table holding composite foreign keys from both participating entities.',
    orderIndex: 1,
  },
  {
    slug: 'bcs403-sql-joins',
    subjectCode: 'BCS403',
    conceptName: 'SQL Joins, GROUP BY & HAVING',
    moduleNumber: 3,
    description: 'Inner vs outer joins, correlated subqueries, and filtering aggregated groups.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Avoid accidental Cartesian products by specifying join predicates',
      'Use WHERE for row filtering and HAVING for group filtering',
    ],
    keyFormula: 'SELECT ... FROM A JOIN B ON A.k = B.k GROUP BY ... HAVING ...',
    refresherSummary:
      'WHERE filters individual rows before grouping; HAVING filters aggregated groups after GROUP BY executes.',
    orderIndex: 2,
  },
  {
    slug: 'bcs403-normalization',
    subjectCode: 'BCS403',
    conceptName: 'Functional Dependencies & BCNF',
    moduleNumber: 4,
    description: 'Closure of attributes, candidate keys, 3NF vs BCNF decomposition, and lossless join checks.',
    difficultyLevel: 'advanced',
    learningObjectives: [
      'Compute X⁺ attribute closure to find candidate keys',
      'Verify BCNF: every non-trivial X → Y has superkey X',
    ],
    keyFormula: 'BCNF: ∀ non-trivial X → Y, X must be a Superkey',
    refresherSummary:
      'First compute all candidate keys via attribute closure X⁺. A relation is in BCNF only if every determinant on the left side of a non-trivial FD is a superkey.',
    orderIndex: 3,
  },

  // BCS503
  {
    slug: 'bcs503-dfa-nfa',
    subjectCode: 'BCS503',
    conceptName: 'Finite Automata (DFA / NFA) & Regex',
    moduleNumber: 1,
    description: 'Regular language recognition, subset construction, and Myhill-Nerode state minimization.',
    difficultyLevel: 'foundational',
    learningObjectives: [
      'Convert NFA with ε-transitions to equivalent DFA',
      'Apply Pumping Lemma to prove non-regularity',
    ],
    keyFormula: 'δ*(q, wa) = δ(δ*(q, w), a)',
    refresherSummary:
      'DFAs have finite memory and cannot count unbounded matched symbols like aⁿbⁿ. Subset construction tracks sets of active NFA states.',
    orderIndex: 1,
  },
  {
    slug: 'bcs503-cfg-pda',
    subjectCode: 'BCS503',
    conceptName: 'Context-Free Grammars & PDAs',
    moduleNumber: 3,
    description: 'Ambiguity, Chomsky Normal Form, and stack-driven Pushdown Automata.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Eliminate left recursion and unit productions for CNF',
      'Design PDA stack push/pop rules for nested structures',
    ],
    keyFormula: 'CNF: A → BC  or  A → a',
    refresherSummary:
      'PDAs augment finite automata with a LIFO stack—allowing them to match balanced parentheses or aⁿbⁿ, though not aⁿbⁿcⁿ.',
    orderIndex: 2,
  },
  {
    slug: 'bcs503-turing-decidability',
    subjectCode: 'BCS503',
    conceptName: 'Turing Machines & Halting Problem',
    moduleNumber: 5,
    description: 'Recursively enumerable vs decidable languages and diagonalization undecidability.',
    difficultyLevel: 'advanced',
    learningObjectives: [
      'Distinguish Turing-decidable from Turing-recognizable',
      'Explain Rice theorem and Halting problem reduction',
    ],
    keyFormula: 'Decidable ⊂ Recognizable (RE)',
    refresherSummary:
      'A language is decidable if a Turing machine halts on every input (accept or reject). The Halting Problem is recognizable but undecidable.',
    orderIndex: 3,
  },

  // BCS602
  {
    slug: 'bcs602-gradient-descent',
    subjectCode: 'BCS602',
    conceptName: 'Linear Regression & Gradient Descent',
    moduleNumber: 2,
    description: 'Loss surface minimization, learning rate stability, and closed-form normal equations.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Update weights opposite the loss gradient ∇J(θ)',
      'Diagnose divergence from overly large learning rates',
    ],
    keyFormula: 'θ := θ - α ∇J(θ)',
    refresherSummary:
      'Gradient descent steps along the negative gradient of the cost function. Large step sizes α overshoot the bowl minimum and diverge.',
    orderIndex: 1,
  },
  {
    slug: 'bcs602-bayes-trees',
    subjectCode: 'BCS602',
    conceptName: 'Naive Bayes & Decision Tree Entropy',
    moduleNumber: 3,
    description: 'Conditional independence assumption, Laplace smoothing, and Information Gain splitting.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Compute Shannon entropy H(S) and Information Gain',
      'Apply Laplace smoothing to prevent zero likelihood products',
    ],
    keyFormula: 'H(S) = -Σ pᵢ log₂(pᵢ)',
    refresherSummary:
      'Decision trees pick the attribute maximizing Information Gain (reduction in entropy). Naive Bayes avoids zero-probability collapse using +1 Laplace smoothing.',
    orderIndex: 2,
  },
  {
    slug: 'bcs602-neural-backprop',
    subjectCode: 'BCS602',
    conceptName: 'Neural Networks & Backpropagation',
    moduleNumber: 5,
    description: 'Chain rule gradient flow across hidden layers, activation non-linearities, and vanishing gradients.',
    difficultyLevel: 'advanced',
    learningObjectives: [
      'Propagate output error sensitivities via chain rule',
      'Explain why ReLU mitigates sigmoid gradient saturation',
    ],
    keyFormula: '∂L/∂Wˡ = δˡ (aˡ⁻¹)ᵀ',
    refresherSummary:
      'Backpropagation is multivariable chain rule applied backward from the loss layer. Sigmoid derivatives peak at 0.25, shrinking gradients across deep layers.',
    orderIndex: 3,
  },

  // BCS703
  {
    slug: 'bcs703-aes-symmetric',
    subjectCode: 'BCS703',
    conceptName: 'AES Symmetric Block Cipher Rounds',
    moduleNumber: 2,
    description: 'SubBytes, ShiftRows, MixColumns, AddRoundKey, and CBC vs CTR block modes.',
    difficultyLevel: 'intermediate',
    learningObjectives: [
      'Contrast ECB pattern leakage against CBC/CTR modes',
      'Identify diffusion vs confusion stages in AES',
    ],
    keyFormula: 'AES-128: 10 rounds · 128-bit state matrix',
    refresherSummary:
      'Never use ECB mode for structured data—identical plaintext blocks yield identical ciphertext blocks. CTR and CBC randomize blocks via IV/nonce.',
    orderIndex: 1,
  },
  {
    slug: 'bcs703-rsa-pkc',
    subjectCode: 'BCS703',
    conceptName: 'RSA Public-Key & Euler Totient',
    moduleNumber: 3,
    description: 'Modular exponentiation keys, φ(n) = (p-1)(q-1), and private key inversion.',
    difficultyLevel: 'advanced',
    learningObjectives: [
      'Compute private key d ≡ e⁻¹ mod φ(n)',
      'Encrypt/decrypt with Mᵉ mod n and Cᵈ mod n',
    ],
    keyFormula: 'e·d ≡ 1 (mod (p-1)(q-1))',
    refresherSummary:
      'RSA key generation computes d as the modular inverse of e modulo φ(n) = (p-1)(q-1), NOT modulo n itself.',
    orderIndex: 2,
  },
  {
    slug: 'bcs703-tls-auth',
    subjectCode: 'BCS703',
    conceptName: 'Digital Signatures & TLS Handshake',
    moduleNumber: 5,
    description: 'Hash-then-sign integrity, X.509 certificate chains, and forward secrecy via ECDHE.',
    difficultyLevel: 'advanced',
    learningObjectives: [
      'Verify why senders sign with their private key',
      'Explain ephemeral Diffie-Hellman forward secrecy',
    ],
    keyFormula: 'Sig = (H(m))ᵈ mod n  |  Verify: Sigᵉ ≡ H(m) (mod n)',
    refresherSummary:
      'Digital signatures sign the message digest with the sender’s private key so anyone with the public key can verify authenticity and non-repudiation.',
    orderIndex: 3,
  },
];

const VTU_PREREQUISITES: PrerequisiteSeed[] = [
  { conceptSlug: 'bmats101-eigenvalues', prerequisiteSlug: 'bmats101-rank-echelon', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bmats201-vector-fields', prerequisiteSlug: 'bmats101-taylor-series', relationship: 'builds_on', weight: 0.8 },
  { conceptSlug: 'bmats201-numerical-roots', prerequisiteSlug: 'bmats101-taylor-series', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs301-markov-chains', prerequisiteSlug: 'bmats101-eigenvalues', relationship: 'core_foundation', weight: 1.0 },
  { conceptSlug: 'bcs301-markov-chains', prerequisiteSlug: 'bcs301-probability-bayes', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs301-random-variables', prerequisiteSlug: 'bcs301-probability-bayes', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs304-recursion-trees', prerequisiteSlug: 'bcs304-stacks-queues', relationship: 'core_foundation', weight: 1.0 },
  { conceptSlug: 'bcs304-graphs-traversal', prerequisiteSlug: 'bcs304-recursion-trees', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs401-asymptotic-recurrences', prerequisiteSlug: 'bcs304-recursion-trees', relationship: 'core_foundation', weight: 1.0 },
  { conceptSlug: 'bcs401-greedy-graphs', prerequisiteSlug: 'bcs304-graphs-traversal', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs401-dynamic-programming', prerequisiteSlug: 'bcs401-asymptotic-recurrences', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs401-dynamic-programming', prerequisiteSlug: 'bcs304-recursion-trees', relationship: 'core_foundation', weight: 1.0 },
  { conceptSlug: 'bcs403-sql-joins', prerequisiteSlug: 'bcs403-er-relational', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs403-normalization', prerequisiteSlug: 'bcs403-er-relational', relationship: 'core_foundation', weight: 0.9 },
  { conceptSlug: 'bcs403-normalization', prerequisiteSlug: 'bcs403-sql-joins', relationship: 'builds_on', weight: 0.7 },
  { conceptSlug: 'bcs503-dfa-nfa', prerequisiteSlug: 'bcs304-graphs-traversal', relationship: 'builds_on', weight: 0.8 },
  { conceptSlug: 'bcs503-cfg-pda', prerequisiteSlug: 'bcs503-dfa-nfa', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs503-cfg-pda', prerequisiteSlug: 'bcs304-stacks-queues', relationship: 'core_foundation', weight: 0.9 },
  { conceptSlug: 'bcs503-turing-decidability', prerequisiteSlug: 'bcs503-cfg-pda', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs602-gradient-descent', prerequisiteSlug: 'bmats201-vector-fields', relationship: 'core_foundation', weight: 1.0 },
  { conceptSlug: 'bcs602-gradient-descent', prerequisiteSlug: 'bmats101-taylor-series', relationship: 'builds_on', weight: 0.8 },
  { conceptSlug: 'bcs602-bayes-trees', prerequisiteSlug: 'bcs301-probability-bayes', relationship: 'core_foundation', weight: 1.0 },
  { conceptSlug: 'bcs602-bayes-trees', prerequisiteSlug: 'bcs301-random-variables', relationship: 'builds_on', weight: 0.8 },
  { conceptSlug: 'bcs602-neural-backprop', prerequisiteSlug: 'bcs602-gradient-descent', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs602-neural-backprop', prerequisiteSlug: 'bmats101-eigenvalues', relationship: 'builds_on', weight: 0.7 },
  { conceptSlug: 'bcs703-rsa-pkc', prerequisiteSlug: 'bmats101-modular-arithmetic', relationship: 'core_foundation', weight: 1.0 },
  { conceptSlug: 'bcs703-tls-auth', prerequisiteSlug: 'bcs703-rsa-pkc', relationship: 'requires', weight: 1.0 },
  { conceptSlug: 'bcs703-tls-auth', prerequisiteSlug: 'bcs703-aes-symmetric', relationship: 'requires', weight: 0.9 },
];

const VTU_QUESTIONS: QuestionSeed[] = [
  // BMATS101
  {
    slug: 'q-bmats101-rank-1',
    conceptSlug: 'bmats101-rank-echelon',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2024 · VTU 2022 Scheme',
    prompt: 'For a non-homogeneous system AX = B in 3 unknowns, row reduction gives rank(A) = 2 and rank([A|B]) = 3. What can be concluded?',
    options: [
      { id: 'a', text: 'The system has infinitely many solutions', isCorrect: false, misconceptionTag: 'rank-consistency-confusion', misconceptionSummary: 'Confused rank(A) < n with infinite solutions without checking augmented rank.' },
      { id: 'b', text: 'The system is inconsistent and has no solution', isCorrect: true },
      { id: 'c', text: 'The system has a unique solution', isCorrect: false, misconceptionTag: 'unique-rank-error', misconceptionSummary: 'Assumed rank = 2 implies unique solution for 3 variables.' },
      { id: 'd', text: 'Only the trivial solution X = 0 exists', isCorrect: false, misconceptionTag: 'homogeneous-mixup', misconceptionSummary: 'Applied homogeneous system rule to a non-homogeneous system.' },
    ],
    explanation: 'When rank(A) ≠ rank([A|B]), a pivot appears in the augmented column (0 = nonzero), making the system inconsistent with zero solutions.',
    difficulty: 1,
  },
  {
    slug: 'q-bmats101-eigen-1',
    conceptSlug: 'bmats101-eigenvalues',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2025 · VTU 2022 Scheme',
    prompt: 'A 3×3 matrix A has eigenvalues 2, -1, and 4. What is the determinant of A⁻¹?',
    options: [
      { id: 'a', text: '-8', isCorrect: false, misconceptionTag: 'inverse-eigen-flip', misconceptionSummary: 'Computed det(A) instead of det(A⁻¹).', rootPrerequisiteSlug: 'bmats101-rank-echelon' },
      { id: 'b', text: '-1/8', isCorrect: true },
      { id: 'c', text: '5', isCorrect: false, misconceptionTag: 'trace-det-swap', misconceptionSummary: 'Summed the eigenvalues (trace) instead of taking their product (determinant).' },
      { id: 'd', text: '1/5', isCorrect: false, misconceptionTag: 'trace-inverse-error', misconceptionSummary: 'Inverted the trace instead of the determinant.' },
    ],
    explanation: 'The determinant equals the product of eigenvalues: det(A) = 2 × (-1) × 4 = -8. Therefore det(A⁻¹) = 1 / det(A) = -1/8.',
    difficulty: 2,
  },
  {
    slug: 'q-bmats101-eigen-reassess',
    conceptSlug: 'bmats101-eigenvalues',
    questionType: 'reassessment',
    vtuExamCycle: 'Jan 2026 · Model Paper',
    prompt: 'If a 2×2 matrix has trace 7 and determinant 10, what are its eigenvalues?',
    options: [
      { id: 'a', text: '2 and 5', isCorrect: true },
      { id: 'b', text: '1 and 10', isCorrect: false, misconceptionTag: 'trace-det-swap', misconceptionSummary: 'Matched determinant without checking trace sum.' },
      { id: 'c', text: '-2 and -5', isCorrect: false, misconceptionTag: 'characteristic-sign-error', misconceptionSummary: 'Missed negative sign in λ² - tr(A)λ + det(A) = 0.' },
      { id: 'd', text: '3 and 4', isCorrect: false, misconceptionTag: 'det-mismatch', misconceptionSummary: 'Matched trace without matching determinant product.' },
    ],
    explanation: 'From λ² - (trace)λ + det = 0 → λ² - 7λ + 10 = 0, giving eigenvalues 2 and 5.',
    difficulty: 2,
  },
  {
    slug: 'q-bmats101-taylor-1',
    conceptSlug: 'bmats101-taylor-series',
    questionType: 'diagnostic',
    vtuExamCycle: 'Feb 2023 · VTU 2022 Scheme',
    prompt: 'In the Maclaurin series expansion of e^(2x), what is the coefficient of x³?',
    options: [
      { id: 'a', text: '4/3', isCorrect: true },
      { id: 'b', text: '8/3', isCorrect: false, misconceptionTag: 'factorial-denominator-error', misconceptionSummary: 'Divided by 3 instead of 3! = 6.' },
      { id: 'c', text: '2/6', isCorrect: false, misconceptionTag: 'chain-rule-power-omission', misconceptionSummary: 'Forgot to raise the inner derivative factor 2 to the 3rd power.' },
      { id: 'd', text: '8', isCorrect: false, misconceptionTag: 'factorial-omission', misconceptionSummary: 'Omitted division by n! in Taylor expansion.' },
    ],
    explanation: 'The x³ term is (2x)³/3! = 8x³/6 = (4/3)x³.',
    difficulty: 2,
  },
  {
    slug: 'q-bmats101-mod-1',
    conceptSlug: 'bmats101-modular-arithmetic',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jun 2024 · VTU 2022 Scheme',
    prompt: 'Using Fermat’s Little Theorem, what is 3¹⁰⁰ mod 11?',
    options: [
      { id: 'a', text: '1', isCorrect: true },
      { id: 'b', text: '3', isCorrect: false, misconceptionTag: 'exponent-mod-p-error', misconceptionSummary: 'Reduced exponent modulo p (11) instead of modulo p-1 (10).' },
      { id: 'c', text: '9', isCorrect: false, misconceptionTag: 'remainder-squaring-error', misconceptionSummary: 'Misapplied modular exponent reduction.' },
      { id: 'd', text: '0', isCorrect: false, misconceptionTag: 'coprime-zero-error', misconceptionSummary: 'Confused non-divisible base with zero remainder.' },
    ],
    explanation: 'Since 11 is prime and gcd(3, 11) = 1, 3¹⁰ ≡ 1 (mod 11). Thus 3¹⁰⁰ = (3¹⁰)¹⁰ ≡ 1¹⁰ ≡ 1 (mod 11).',
    difficulty: 2,
  },
  {
    slug: 'q-bmats101-mod-reassess',
    conceptSlug: 'bmats101-modular-arithmetic',
    questionType: 'reassessment',
    vtuExamCycle: 'Dec 2025 · VTU 2022 Scheme',
    prompt: 'What is the multiplicative inverse of 5 modulo 11?',
    options: [
      { id: 'a', text: '9', isCorrect: true },
      { id: 'b', text: '6', isCorrect: false, misconceptionTag: 'additive-inverse-confusion', misconceptionSummary: 'Computed additive inverse (11 - 5 = 6) instead of multiplicative inverse.' },
      { id: 'c', text: '2', isCorrect: false, misconceptionTag: 'division-truncation-error', misconceptionSummary: 'Took floor(11/5) = 2 instead of solving 5x ≡ 1 (mod 11).' },
      { id: 'd', text: '7', isCorrect: false, misconceptionTag: 'euclid-arithmetic-slip', misconceptionSummary: '5 × 7 = 35 ≡ 2 (mod 11), not 1.' },
    ],
    explanation: '5 × 9 = 45 = 4(11) + 1 ≡ 1 (mod 11), so 9 is the multiplicative inverse.',
    difficulty: 1,
  },

  // BMATS201
  {
    slug: 'q-bmats201-vec-1',
    conceptSlug: 'bmats201-vector-fields',
    questionType: 'diagnostic',
    vtuExamCycle: 'Aug 2023 · VTU 2022 Scheme',
    prompt: 'Given scalar field φ(x, y, z) = x²y + yz², what is the direction of steepest increase at point (1, 1, 1)?',
    options: [
      { id: 'a', text: '2i + 2j + 2k', isCorrect: true },
      { id: 'b', text: 'i + 2j + k', isCorrect: false, misconceptionTag: 'partial-derivative-omission', misconceptionSummary: 'Missed one additive term when computing ∂φ/∂y.' },
      { id: 'c', text: '-2i - 2j - 2k', isCorrect: false, misconceptionTag: 'gradient-sign-inversion', misconceptionSummary: 'Reported steepest descent (-∇φ) instead of steepest ascent (+∇φ).' },
      { id: 'd', text: '2i + j + 2k', isCorrect: false, misconceptionTag: 'partial-derivative-omission', misconceptionSummary: 'Treated y in yz² as constant when differentiating with respect to y.' },
    ],
    explanation: '∇φ = (2xy)i + (x² + z²)j + (2yz)k. At (1, 1, 1), ∇φ = 2i + 2j + 2k.',
    difficulty: 2,
  },
  {
    slug: 'q-bmats201-num-1',
    conceptSlug: 'bmats201-numerical-roots',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2024 · VTU 2022 Scheme',
    prompt: 'In Newton-Raphson iteration, why can convergence fail if x₀ is chosen near a local extremum of f(x)?',
    options: [
      { id: 'a', text: 'f\'(x₀) approaches 0, causing division by near-zero and wild tangent jumps', isCorrect: true },
      { id: 'b', text: 'f(x₀) becomes negative', isCorrect: false, misconceptionTag: 'bisection-condition-confusion', misconceptionSummary: 'Confused Newton-Raphson with Bisection bracket sign rules.' },
      { id: 'c', text: 'Simpson’s rule requires an even number of intervals', isCorrect: false, misconceptionTag: 'quadrature-mixup', misconceptionSummary: 'Mixed numerical integration constraints with root finding.' },
      { id: 'd', text: 'The Taylor series truncates to zero', isCorrect: false, misconceptionTag: 'taylor-remainder-confusion', misconceptionSummary: 'Misunderstood first-order Taylor tangent approximation.', rootPrerequisiteSlug: 'bmats101-taylor-series' },
    ],
    explanation: 'Because x_{n+1} = x_n - f(x_n)/f\'(x_n), a near-zero derivative near a local minimum or maximum sends the tangent far away from the root.',
    difficulty: 2,
  },
  {
    slug: 'q-bmats201-vec-reassess',
    conceptSlug: 'bmats201-vector-fields',
    questionType: 'reassessment',
    vtuExamCycle: 'Jan 2026 · Model Paper',
    prompt: 'A vector field F is called solenoidal if which condition holds everywhere in its domain?',
    options: [
      { id: 'a', text: '∇ · F = 0', isCorrect: true },
      { id: 'b', text: '∇ × F = 0', isCorrect: false, misconceptionTag: 'div-curl-confusion', misconceptionSummary: 'Confused irrotational (zero curl) with solenoidal (zero divergence).' },
      { id: 'c', text: '∇F = 1', isCorrect: false, misconceptionTag: 'vector-operator-confusion', misconceptionSummary: 'Applied scalar gradient notation to a vector field.' },
      { id: 'd', text: 'F · ∇ = 0', isCorrect: false, misconceptionTag: 'operator-order-error', misconceptionSummary: 'Reversed the dot product with the del operator.' },
    ],
    explanation: 'Zero divergence (∇ · F = 0) indicates zero net outward flux density, defining a solenoidal field.',
    difficulty: 1,
  },

  // BCS301
  {
    slug: 'q-bcs301-bayes-1',
    conceptSlug: 'bcs301-probability-bayes',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2024 · VTU 2022 Scheme',
    prompt: 'A spam filter flags 90% of spam emails and 5% of genuine emails. If 20% of incoming mail is spam, what is P(Spam | Flagged)?',
    options: [
      { id: 'a', text: '0.818 (approx 81.8%)', isCorrect: true },
      { id: 'b', text: '0.900 (90.0%)', isCorrect: false, misconceptionTag: 'base-rate-neglect', misconceptionSummary: 'Equated P(Spam | Flagged) with P(Flagged | Spam), ignoring the 20% prior.' },
      { id: 'c', text: '0.180 (18.0%)', isCorrect: false, misconceptionTag: 'bayes-denominator-omission', misconceptionSummary: 'Computed joint probability P(Spam ∩ Flagged) without normalizing by P(Flagged).' },
      { id: 'd', text: '0.220 (22.0%)', isCorrect: false, misconceptionTag: 'total-prob-only', misconceptionSummary: 'Calculated the denominator P(Flagged) = 0.22 instead of the posterior ratio.' },
    ],
    explanation: 'P(Flagged) = 0.90(0.20) + 0.05(0.80) = 0.18 + 0.04 = 0.22. P(Spam | Flagged) = 0.18 / 0.22 = 9/11 ≈ 0.818.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs301-rv-1',
    conceptSlug: 'bcs301-random-variables',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2024 · VTU 2022 Scheme',
    prompt: 'Server packet drops follow a Poisson distribution with mean λ = 3 per minute. What is the variance of packet drops per minute?',
    options: [
      { id: 'a', text: '3', isCorrect: true },
      { id: 'b', text: '√3', isCorrect: false, misconceptionTag: 'sd-variance-confusion', misconceptionSummary: 'Reported standard deviation √λ instead of variance λ.' },
      { id: 'c', text: '9', isCorrect: false, misconceptionTag: 'variance-squared-error', misconceptionSummary: 'Squared the mean assuming Var = λ².' },
      { id: 'd', text: '3e⁻³', isCorrect: false, misconceptionTag: 'pmf-variance-confusion', misconceptionSummary: 'Evaluated P(X=1) instead of the distribution variance.' },
    ],
    explanation: 'A defining property of the Poisson(λ) distribution is that both its mean and its variance equal λ = 3.',
    difficulty: 1,
  },
  {
    slug: 'q-bcs301-markov-1',
    conceptSlug: 'bcs301-markov-chains',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jun 2025 · VTU 2022 Scheme',
    prompt: 'A 2-state Markov chain has transition matrix P = [[0.7, 0.3], [0.4, 0.6]]. What is its steady-state distribution π = [π₁, π₂]?',
    options: [
      { id: 'a', text: '[4/7, 3/7]', isCorrect: true },
      { id: 'b', text: '[3/7, 4/7]', isCorrect: false, misconceptionTag: 'transpose-multiplication-error', misconceptionSummary: 'Solved Pπ = π (column-stochastic) instead of πP = π (row-stochastic).' },
      { id: 'c', text: '[0.7, 0.3]', isCorrect: false, misconceptionTag: 'first-row-shortcut', misconceptionSummary: 'Copied the first row of P instead of solving the stationary eigenvector.', rootPrerequisiteSlug: 'bmats101-eigenvalues' },
      { id: 'd', text: '[0.5, 0.5]', isCorrect: false, misconceptionTag: 'uniform-assumption', misconceptionSummary: 'Assumed equal stationary probabilities for asymmetric transitions.' },
    ],
    explanation: 'Solving πP = π gives 0.7π₁ + 0.4π₂ = π₁ → 0.3π₁ = 0.4π₂. With π₁ + π₂ = 1, π₁ = 4/7 and π₂ = 3/7.',
    difficulty: 3,
  },

  // BCS304
  {
    slug: 'q-bcs304-stack-1',
    conceptSlug: 'bcs304-stacks-queues',
    questionType: 'diagnostic',
    vtuExamCycle: 'Feb 2023 · VTU 2022 Scheme',
    prompt: 'What is the value of the postfix expression: 6 2 3 + - 3 8 2 / + * ?',
    options: [
      { id: 'a', text: '7', isCorrect: true },
      { id: 'b', text: '-7', isCorrect: false, misconceptionTag: 'subtraction-operand-order', misconceptionSummary: 'Evaluated (2+3) - 6 instead of 6 - (2+3) when popping stack operands.' },
      { id: 'c', text: '14', isCorrect: false, misconceptionTag: 'division-operand-order', misconceptionSummary: 'Popped divisor/dividend in reversed order.' },
      { id: 'd', text: '1', isCorrect: false, misconceptionTag: 'operator-precedence-error', misconceptionSummary: 'Applied multiplication before finishing the right subexpression.' },
    ],
    explanation: '6 - (2 + 3) = 1; 3 + (8 / 2) = 7; 1 * 7 = 7.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs304-bst-1',
    conceptSlug: 'bcs304-recursion-trees',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2024 · VTU 2022 Scheme',
    prompt: 'A binary tree has root 20, left child 10, and node 10 has right child 25. Is this a valid Binary Search Tree?',
    options: [
      { id: 'a', text: 'No, because 25 is in the left subtree of 20 but 25 > 20', isCorrect: true },
      { id: 'b', text: 'Yes, because 25 > 10 satisfies the local child rule', isCorrect: false, misconceptionTag: 'local-bst-check', misconceptionSummary: 'Checked only immediate parent-child ordering instead of the global subtree invariant.' },
      { id: 'c', text: 'Yes, if it is balanced via AVL rotation', isCorrect: false, misconceptionTag: 'avl-bst-confusion', misconceptionSummary: 'Confused height balance with BST value ordering.' },
      { id: 'd', text: 'No, because node 10 lacks a left child', isCorrect: false, misconceptionTag: 'full-tree-confusion', misconceptionSummary: 'Assumed BST nodes must have two children.' },
    ],
    explanation: 'Every node in the left subtree of root 20 must be strictly < 20. Since 25 > 20, the BST invariant is violated.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs304-bst-reassess',
    conceptSlug: 'bcs304-recursion-trees',
    questionType: 'reassessment',
    vtuExamCycle: 'Jan 2026 · Model Paper',
    prompt: 'Which traversal of a valid Binary Search Tree always outputs keys in non-decreasing sorted order?',
    options: [
      { id: 'a', text: 'Inorder (Left, Root, Right)', isCorrect: true },
      { id: 'b', text: 'Preorder (Root, Left, Right)', isCorrect: false, misconceptionTag: 'traversal-order-mixup', misconceptionSummary: 'Preorder visits root before left subtree, breaking sorted output.' },
      { id: 'c', text: 'Postorder (Left, Right, Root)', isCorrect: false, misconceptionTag: 'traversal-order-mixup', misconceptionSummary: 'Postorder visits root last, yielding bottom-up evaluation order.' },
      { id: 'd', text: 'Level-order BFS', isCorrect: false, misconceptionTag: 'bfs-dfs-mixup', misconceptionSummary: 'Level-order groups nodes by depth rather than key order.' },
    ],
    explanation: 'Because all left-subtree keys are ≤ root ≤ right-subtree keys, Left → Root → Right produces sorted output.',
    difficulty: 1,
  },
  {
    slug: 'q-bcs304-graph-1',
    conceptSlug: 'bcs304-graphs-traversal',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2025 · VTU 2022 Scheme',
    prompt: 'Which traversal guarantees finding a path with the minimum number of edges between two vertices in an unweighted graph?',
    options: [
      { id: 'a', text: 'Breadth-First Search (BFS) using a queue', isCorrect: true },
      { id: 'b', text: 'Depth-First Search (DFS) using recursion', isCorrect: false, misconceptionTag: 'dfs-shortest-path-myth', misconceptionSummary: 'Assumed DFS finds shortest paths; DFS may take a deep detour first.' },
      { id: 'c', text: 'Topological Sort', isCorrect: false, misconceptionTag: 'topo-shortest-confusion', misconceptionSummary: 'Topological sort orders DAG dependencies rather than shortest hop distance.' },
      { id: 'd', text: 'Postorder Tree Traversal', isCorrect: false, misconceptionTag: 'tree-graph-confusion', misconceptionSummary: 'General graphs can contain cycles and need visited tracking.' },
    ],
    explanation: 'BFS expands vertices in increasing order of hop distance from the source, guaranteeing the shortest unweighted path.',
    difficulty: 1,
  },

  // BCS401
  {
    slug: 'q-bcs401-master-1',
    conceptSlug: 'bcs401-asymptotic-recurrences',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2024 · VTU 2022 Scheme',
    prompt: 'Using the Master Theorem, what is the tight asymptotic time complexity of T(n) = 4T(n/2) + n²?',
    codeOrFormula: 'T(n) = 4T(n/2) + n²',
    options: [
      { id: 'a', text: 'Θ(n² log n)', isCorrect: true },
      { id: 'b', text: 'Θ(n²)', isCorrect: false, misconceptionTag: 'master-case2-log-omission', misconceptionSummary: 'Forgot the log n factor when f(n) = Θ(n^(log_b a)) in Case 2.', rootPrerequisiteSlug: 'bcs304-recursion-trees' },
      { id: 'c', text: 'Θ(n log n)', isCorrect: false, misconceptionTag: 'mergesort-memorization', misconceptionSummary: 'Copied Merge Sort complexity without computing a=4, b=2 → n².' },
      { id: 'd', text: 'Θ(n⁴)', isCorrect: false, misconceptionTag: 'branching-exponent-error', misconceptionSummary: 'Used a=4 directly as the polynomial exponent instead of log₂(4)=2.' },
    ],
    explanation: 'Here a = 4, b = 2, so n^(log₂ 4) = n². Since f(n) = Θ(n²), Master Theorem Case 2 gives Θ(n² log n).',
    difficulty: 2,
  },
  {
    slug: 'q-bcs401-greedy-1',
    conceptSlug: 'bcs401-greedy-graphs',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2025 · VTU 2022 Scheme',
    prompt: 'Why can Dijkstra’s algorithm produce an incorrect shortest path if an edge has a negative weight?',
    options: [
      { id: 'a', text: 'Once a vertex is finalized, a later path through a negative edge cannot update it', isCorrect: true },
      { id: 'b', text: 'Priority queues cannot store negative numbers', isCorrect: false, misconceptionTag: 'heap-constraint-myth', misconceptionSummary: 'Min-heaps handle negative keys fine; the issue is greedy finality.' },
      { id: 'c', text: 'Kruskal’s MST requires positive edges too', isCorrect: false, misconceptionTag: 'mst-shortest-confusion', misconceptionSummary: 'Kruskal actually handles negative weights because MST depends on relative edge order.' },
      { id: 'd', text: 'Adjacency lists disallow negative weights', isCorrect: false, misconceptionTag: 'representation-confusion', misconceptionSummary: 'Graph representation does not restrict edge weight signs.', rootPrerequisiteSlug: 'bcs304-graphs-traversal' },
    ],
    explanation: 'Dijkstra assumes path weights only grow when adding edges. A negative edge can make a previously finalized distance suboptimal.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs401-dp-1',
    conceptSlug: 'bcs401-dynamic-programming',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2025 · VTU 2022 Scheme',
    prompt: 'Naive recursive Fibonacci takes O(2ⁿ) time, whereas bottom-up DP takes O(n). What key property makes DP applicable?',
    options: [
      { id: 'a', text: 'Overlapping subproblems and optimal substructure', isCorrect: true },
      { id: 'b', text: 'Greedy choice property at each branch', isCorrect: false, misconceptionTag: 'greedy-vs-dp-confusion', misconceptionSummary: 'Confused greedy local choices with DP subproblem reuse.' },
      { id: 'c', text: 'Constant O(1) recursion stack depth', isCorrect: false, misconceptionTag: 'recursion-stack-misconception', misconceptionSummary: 'Missed that naive recursion grows linearly in stack depth and exponentially in calls.', rootPrerequisiteSlug: 'bcs304-recursion-trees' },
      { id: 'd', text: 'Dividing the input into disjoint halves', isCorrect: false, misconceptionTag: 'divide-conquer-dp-confusion', misconceptionSummary: 'Disjoint subproblems describe Divide & Conquer, not overlapping DP.', rootPrerequisiteSlug: 'bcs401-asymptotic-recurrences' },
    ],
    explanation: 'Recursion trees repeat the same F(k) subproblems exponentially often; memoizing/tabulating overlapping subproblems eliminates redundant work.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs401-dp-reassess',
    conceptSlug: 'bcs401-dynamic-programming',
    questionType: 'reassessment',
    vtuExamCycle: 'Jan 2026 · Model Paper',
    prompt: 'In the 0/1 Knapsack problem with n items and capacity W, what is the standard DP table time and space complexity?',
    options: [
      { id: 'a', text: 'O(nW) time using bottom-up tabulation', isCorrect: true },
      { id: 'b', text: 'O(n log n) by sorting value/weight ratio', isCorrect: false, misconceptionTag: 'fractional-knapsack-confusion', misconceptionSummary: 'Value/weight greedy sorting only works for Fractional Knapsack, not 0/1 Knapsack.' },
      { id: 'c', text: 'O(2ⁿ) even with memoization', isCorrect: false, misconceptionTag: 'dp-complexity-misconception', misconceptionSummary: 'Memoization collapses the search to n×W unique states.' },
      { id: 'd', text: 'O(n + W)', isCorrect: false, misconceptionTag: 'state-dimension-error', misconceptionSummary: 'Missed the 2D dependency across both item index and remaining capacity.' },
    ],
    explanation: '0/1 Knapsack requires evaluating states (i, w) for 1 ≤ i ≤ n and 0 ≤ w ≤ W, yielding pseudo-polynomial O(nW) time.',
    difficulty: 2,
  },

  // BCS403
  {
    slug: 'q-bcs403-er-1',
    conceptSlug: 'bcs403-er-relational',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2024 · VTU 2022 Scheme',
    prompt: 'When mapping an M:N relationship "Enrolled(Student, Course)" into relational tables, how many tables are required?',
    options: [
      { id: 'a', text: '3 tables (Student, Course, and an Enrollment bridge table)', isCorrect: true },
      { id: 'b', text: '2 tables, placing course_id inside Student', isCorrect: false, misconceptionTag: '1nf-multivalued-violation', misconceptionSummary: 'Putting multiple courses in one Student row violates 1NF atomicity.' },
      { id: 'c', text: '1 merged universal table', isCorrect: false, misconceptionTag: 'redundancy-merge-error', misconceptionSummary: 'Merging M:N entities into one table introduces massive update anomalies.' },
      { id: 'd', text: '4 tables with duplicate primary keys', isCorrect: false, misconceptionTag: 'bridge-count-error', misconceptionSummary: 'Only one junction table is needed to represent an M:N relationship.' },
    ],
    explanation: 'An M:N relationship maps to a dedicated bridge relation containing foreign keys referencing both Student and Course.',
    difficulty: 1,
  },
  {
    slug: 'q-bcs403-sql-1',
    conceptSlug: 'bcs403-sql-joins',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2024 · VTU 2022 Scheme',
    prompt: 'Which SQL clause filters groups AFTER aggregate functions like COUNT(*) or AVG(marks) have been computed?',
    options: [
      { id: 'a', text: 'HAVING', isCorrect: true },
      { id: 'b', text: 'WHERE', isCorrect: false, misconceptionTag: 'where-vs-having-confusion', misconceptionSummary: 'WHERE executes before GROUP BY and cannot filter aggregate results.' },
      { id: 'c', text: 'ORDER BY', isCorrect: false, misconceptionTag: 'sorting-vs-filtering', misconceptionSummary: 'ORDER BY only sorts output rows without filtering.' },
      { id: 'd', text: 'ON', isCorrect: false, misconceptionTag: 'join-predicate-confusion', misconceptionSummary: 'ON specifies join matching predicates between tables.', rootPrerequisiteSlug: 'bcs403-er-relational' },
    ],
    explanation: 'SQL evaluates FROM/JOIN → WHERE → GROUP BY → HAVING → SELECT → ORDER BY. HAVING filters aggregated groups.',
    difficulty: 1,
  },
  {
    slug: 'q-bcs403-norm-1',
    conceptSlug: 'bcs403-normalization',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2025 · VTU 2022 Scheme',
    prompt: 'Relation R(A, B, C) has FDs {A → B, B → C} and candidate key A. What is the highest normal form satisfied by R?',
    options: [
      { id: 'a', text: '2NF (violates 3NF due to transitive dependency A → B → C)', isCorrect: true },
      { id: 'b', text: 'BCNF', isCorrect: false, misconceptionTag: 'superkey-check-omission', misconceptionSummary: 'Missed that B → C has non-superkey B on the left-hand side.' },
      { id: 'c', text: '3NF', isCorrect: false, misconceptionTag: 'transitive-fd-missed', misconceptionSummary: 'Overlooked transitive dependency from key A to non-prime C via B.' },
      { id: 'd', text: '1NF only', isCorrect: false, misconceptionTag: 'partial-vs-transitive-error', misconceptionSummary: 'Since key A is a single attribute, no partial dependency exists; it passes 2NF.' },
    ],
    explanation: 'No partial dependency exists (single-attribute key A), so R is in 2NF. However, B → C is a transitive FD where B is not a superkey and C is non-prime, violating 3NF.',
    difficulty: 3,
  },

  // BCS503
  {
    slug: 'q-bcs503-dfa-1',
    conceptSlug: 'bcs503-dfa-nfa',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2025 · VTU 2022 Scheme',
    prompt: 'Why is the language L = { aⁿbⁿ | n ≥ 0 } NOT regular?',
    options: [
      { id: 'a', text: 'Finite automata have bounded states and cannot remember an unbounded count n', isCorrect: true },
      { id: 'b', text: 'DFAs cannot accept the empty string ε', isCorrect: false, misconceptionTag: 'epsilon-acceptance-myth', misconceptionSummary: 'Making the start state accepting allows a DFA to accept ε.' },
      { id: 'c', text: 'NFAs can recognize it, but DFAs cannot', isCorrect: false, misconceptionTag: 'dfa-nfa-equivalence-error', misconceptionSummary: 'DFAs and NFAs have identical expressive power (both recognize regular languages only).' },
      { id: 'd', text: 'The alphabet has two symbols', isCorrect: false, misconceptionTag: 'alphabet-size-myth', misconceptionSummary: 'Regular languages support arbitrary finite alphabets.' },
    ],
    explanation: 'By the Pumping Lemma / Myhill-Nerode theorem, tracking arbitrary counts of a’s to match b’s requires infinite equivalence classes, exceeding finite DFA memory.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs503-pda-1',
    conceptSlug: 'bcs503-cfg-pda',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jun 2025 · VTU 2022 Scheme',
    prompt: 'What data structure gives a Pushdown Automaton (PDA) strictly more power than a DFA to recognize balanced parentheses?',
    options: [
      { id: 'a', text: 'An unbounded LIFO stack', isCorrect: true },
      { id: 'b', text: 'A fixed-size circular queue', isCorrect: false, misconceptionTag: 'bounded-queue-error', misconceptionSummary: 'A bounded queue still has finite states and only equals a DFA.', rootPrerequisiteSlug: 'bcs304-stacks-queues' },
      { id: 'c', text: 'An adjacency matrix', isCorrect: false, misconceptionTag: 'graph-automata-confusion', misconceptionSummary: 'Matrices represent transitions, not auxiliary unbounded memory.' },
      { id: 'd', text: 'Non-deterministic ε-transitions alone', isCorrect: false, misconceptionTag: 'nfa-pda-confusion', misconceptionSummary: 'ε-NFAs still only recognize regular languages.', rootPrerequisiteSlug: 'bcs503-dfa-nfa' },
    ],
    explanation: 'Pushing opening symbols onto an unbounded LIFO stack and popping on closing symbols lets a PDA match nested context-free structures.',
    difficulty: 1,
  },
  {
    slug: 'q-bcs503-tm-1',
    conceptSlug: 'bcs503-turing-decidability',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2026 · Model Paper',
    prompt: 'Which statement accurately describes the Halting Problem HALT_TM = { ⟨M, w⟩ | M halts on w }?',
    options: [
      { id: 'a', text: 'It is Turing-recognizable (RE) but undecidable', isCorrect: true },
      { id: 'b', text: 'It is decidable if M is deterministic', isCorrect: false, misconceptionTag: 'deterministic-halting-myth', misconceptionSummary: 'Even deterministic Turing machines suffer the diagonalization halting impossibility.' },
      { id: 'c', text: 'It is neither recognizable nor decidable', isCorrect: false, misconceptionTag: 'complement-halting-confusion', misconceptionSummary: 'Its complement is non-RE, whereas HALT_TM itself can be simulated until halting.' },
      { id: 'd', text: 'It is context-free', isCorrect: false, misconceptionTag: 'chomsky-hierarchy-error', misconceptionSummary: 'Context-free languages are always decidable.', rootPrerequisiteSlug: 'bcs503-cfg-pda' },
    ],
    explanation: 'A universal TM can simulate M on w and accept if M halts (making it recognizable), but no TM can always halt and reject non-halting pairs.',
    difficulty: 3,
  },

  // BCS602
  {
    slug: 'q-bcs602-gd-1',
    conceptSlug: 'bcs602-gradient-descent',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2024 · VTU 2022 Scheme',
    prompt: 'During batch gradient descent θ := θ - α∇J(θ), the loss oscillates wildly and grows toward infinity. What is the primary cause?',
    options: [
      { id: 'a', text: 'The learning rate α is too large, overshooting the valley minimum', isCorrect: true },
      { id: 'b', text: 'The gradient sign should be positive (+α∇J)', isCorrect: false, misconceptionTag: 'gradient-ascent-confusion', misconceptionSummary: 'Adding +∇J climbs uphill (gradient ascent) instead of minimizing loss.', rootPrerequisiteSlug: 'bmats201-vector-fields' },
      { id: 'c', text: 'Too many training samples were provided', isCorrect: false, misconceptionTag: 'batch-size-divergence-myth', misconceptionSummary: 'Larger batches smooth gradient estimates rather than causing divergence.' },
      { id: 'd', text: 'Linear regression has multiple local minima', isCorrect: false, misconceptionTag: 'convexity-misconception', misconceptionSummary: 'Ordinary least squares MSE loss is strictly convex with a single global minimum.' },
    ],
    explanation: 'When α exceeds 2/L (curvature bound), steps jump across the parabolic valley with increasing amplitude.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs602-bayes-1',
    conceptSlug: 'bcs602-bayes-trees',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2025 · VTU 2022 Scheme',
    prompt: 'Why is Laplace (+1) smoothing essential in Naive Bayes text classification?',
    options: [
      { id: 'a', text: 'A single unseen word with P(w|c)=0 would multiply the entire class posterior to zero', isCorrect: true },
      { id: 'b', text: 'It removes conditional independence assumptions', isCorrect: false, misconceptionTag: 'naive-independence-confusion', misconceptionSummary: 'Naive Bayes always assumes conditional feature independence given the class.', rootPrerequisiteSlug: 'bcs301-probability-bayes' },
      { id: 'c', text: 'It converts Shannon entropy into Gini impurity', isCorrect: false, misconceptionTag: 'tree-bayes-mixup', misconceptionSummary: 'Entropy and Gini apply to Decision Tree splitting, not Naive Bayes.' },
      { id: 'd', text: 'It normalizes continuous features to Z-scores', isCorrect: false, misconceptionTag: 'gaussian-scaling-confusion', misconceptionSummary: 'Laplace smoothing modifies discrete count estimates, not Z-score standardization.', rootPrerequisiteSlug: 'bcs301-random-variables' },
    ],
    explanation: 'Because Naive Bayes multiplies feature likelihoods Π P(xᵢ|c), any zero count zeroes out the entire product unless smoothed.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs602-nn-1',
    conceptSlug: 'bcs602-neural-backprop',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2026 · Model Paper',
    prompt: 'In deep networks using sigmoid activations σ(z), why do early-layer weights update very slowly?',
    options: [
      { id: 'a', text: 'σ\'(z) ≤ 0.25 at every layer, so chain-rule products vanish exponentially backward', isCorrect: true },
      { id: 'b', text: 'Sigmoid outputs negative values causing sign cancellations', isCorrect: false, misconceptionTag: 'sigmoid-range-error', misconceptionSummary: 'Sigmoid outputs lie in (0, 1), never negative.' },
      { id: 'c', text: 'Chain rule only applies to the output layer', isCorrect: false, misconceptionTag: 'backprop-chain-error', misconceptionSummary: 'Backpropagation recursively propagates chain-rule sensitivities through all layers.', rootPrerequisiteSlug: 'bcs602-gradient-descent' },
      { id: 'd', text: 'Eigenvalues of identity matrices are zero', isCorrect: false, misconceptionTag: 'eigen-identity-error', misconceptionSummary: 'Identity matrices have eigenvalues equal to 1.', rootPrerequisiteSlug: 'bmats101-eigenvalues' },
    ],
    explanation: 'Because max σ\'(z) = 0.25 (and near 0 in saturation tails), multiplying many such derivatives across L layers shrinks gradients exponentially.',
    difficulty: 3,
  },
  {
    slug: 'q-bcs602-gd-reassess',
    conceptSlug: 'bcs602-gradient-descent',
    questionType: 'reassessment',
    vtuExamCycle: 'Dec 2025 · VTU 2022 Scheme',
    prompt: 'To minimize loss J(θ) at point θ where ∇J(θ) points along +i, in which direction should gradient descent step?',
    options: [
      { id: 'a', text: 'Along -i (negative gradient direction)', isCorrect: true },
      { id: 'b', text: 'Along +i (gradient direction)', isCorrect: false, misconceptionTag: 'gradient-ascent-confusion', misconceptionSummary: '+∇J points toward steepest increase, not decrease.' },
      { id: 'c', text: 'Orthogonal along +j', isCorrect: false, misconceptionTag: 'orthogonal-contour-error', misconceptionSummary: 'Moving orthogonal to the gradient follows a level contour with zero immediate loss change.' },
      { id: 'd', text: 'Step size α = 0', isCorrect: false, misconceptionTag: 'zero-step-error', misconceptionSummary: 'Zero learning rate leaves parameters frozen.' },
    ],
    explanation: 'Because +∇J points uphill, moving in -∇J produces the steepest local reduction in loss.',
    difficulty: 1,
  },

  // BCS703
  {
    slug: 'q-bcs703-aes-1',
    conceptSlug: 'bcs703-aes-symmetric',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2024 · VTU 2022 Scheme',
    prompt: 'Why is AES-ECB (Electronic Codebook) mode unsafe for encrypting structured images or multi-block records?',
    options: [
      { id: 'a', text: 'Identical plaintext blocks encrypt to identical ciphertext blocks, leaking patterns', isCorrect: true },
      { id: 'b', text: 'ECB uses only 56-bit DES keys', isCorrect: false, misconceptionTag: 'aes-des-key-confusion', misconceptionSummary: 'AES supports 128/192/256-bit keys regardless of block mode.' },
      { id: 'c', text: 'ECB omits the SubBytes S-box layer', isCorrect: false, misconceptionTag: 'mode-vs-cipher-confusion', misconceptionSummary: 'Block cipher modes wrap the full AES round function rather than altering internal rounds.' },
      { id: 'd', text: 'ECB requires an Initialization Vector (IV) that cannot be transmitted', isCorrect: false, misconceptionTag: 'ecb-iv-confusion', misconceptionSummary: 'ECB does not use an IV—lack of IV/chaining is precisely why identical blocks repeat.' },
    ],
    explanation: 'Without chaining (CBC) or a counter nonce (CTR), identical 128-bit plaintext blocks map deterministically to identical ciphertexts.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs703-rsa-1',
    conceptSlug: 'bcs703-rsa-pkc',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jul 2025 · VTU 2022 Scheme',
    prompt: 'In RSA with primes p = 5, q = 11, and public exponent e = 7, what is the private key d?',
    options: [
      { id: 'a', text: '23', isCorrect: true },
      { id: 'b', text: '8', isCorrect: false, misconceptionTag: 'rsa-mod-n-instead-of-totient', misconceptionSummary: 'Computed 7⁻¹ mod 55 (= 8) instead of modulo φ(n) = (5-1)(11-1) = 40.', rootPrerequisiteSlug: 'bmats101-modular-arithmetic' },
      { id: 'c', text: '33', isCorrect: false, misconceptionTag: 'additive-totient-error', misconceptionSummary: 'Subtracted e from φ(n) (40 - 7 = 33) instead of computing modular inverse.' },
      { id: 'd', text: '7', isCorrect: false, misconceptionTag: 'symmetric-key-confusion', misconceptionSummary: 'Assumed encryption and decryption keys are identical.' },
    ],
    explanation: 'φ(55) = (5-1)(11-1) = 40. We need 7d ≡ 1 (mod 40). Since 7 × 23 = 161 = 4(40) + 1, d = 23.',
    difficulty: 2,
  },
  {
    slug: 'q-bcs703-tls-1',
    conceptSlug: 'bcs703-tls-auth',
    questionType: 'diagnostic',
    vtuExamCycle: 'Jan 2026 · Model Paper',
    prompt: 'When Alice sends a digitally signed contract to Bob using RSA, which key does Alice use to create the signature?',
    options: [
      { id: 'a', text: 'Alice’s private key (applied to the cryptographic hash of the contract)', isCorrect: true },
      { id: 'b', text: 'Bob’s public key', isCorrect: false, misconceptionTag: 'confidentiality-vs-signature', misconceptionSummary: 'Encrypting with Bob’s public key provides confidentiality, not sender authentication.' },
      { id: 'c', text: 'Alice’s public key', isCorrect: false, misconceptionTag: 'public-private-role-swap', misconceptionSummary: 'Anyone knows Alice’s public key; only Alice possesses her private key to prove authorship.', rootPrerequisiteSlug: 'bcs703-rsa-pkc' },
      { id: 'd', text: 'A shared AES-ECB key', isCorrect: false, misconceptionTag: 'symmetric-nonrepudiation-error', misconceptionSummary: 'Symmetric MACs cannot provide third-party non-repudiation.' },
    ],
    explanation: 'Alice signs H(m) with her private key so Bob (and any verifier) can validate authenticity using Alice’s public key.',
    difficulty: 2,
  },
];

// Add a practice question for each core concept so remediation always has interactive practice!
const EXTRA_PRACTICE_QUESTIONS: QuestionSeed[] = VTU_CONCEPTS.map((c, idx) => ({
  slug: `prac-${c.slug}`,
  conceptSlug: c.slug,
  questionType: 'practice',
  vtuExamCycle: '2022–2026 VTU Practice Bank',
  prompt: `Quick Check (${c.conceptName}): Which statement accurately reflects the core principle of ${c.conceptName}?`,
  codeOrFormula: c.keyFormula,
  options: [
    { id: 'a', text: c.refresherSummary, isCorrect: true },
    {
      id: 'b',
      text: `It ignores ${c.learningObjectives[0]?.toLowerCase() ?? 'prerequisite structure'} and relies on brute-force inspection.`,
      isCorrect: false,
      misconceptionTag: 'conceptual-principle-gap',
      misconceptionSummary: `Missed the core invariant: ${c.keyFormula}`,
    },
    {
      id: 'c',
      text: `It only applies when ${c.moduleNumber > 2 ? 'matrix rank equals zero' : 'all inputs are unsorted'}.`,
      isCorrect: false,
      misconceptionTag: 'boundary-condition-misconception',
      misconceptionSummary: 'Applied an invalid domain restriction to the theorem.',
    },
  ],
  explanation: `${c.refresherSummary} Key takeaway: ${c.learningObjectives.join('; ')}.`,
  difficulty: idx % 3 === 0 ? 1 : 2,
}));

const VTU_RESOURCES: ResourceSeed[] = [
  {
    slug: 'res-bmats101-rank',
    conceptSlug: 'bmats101-rank-echelon',
    title: 'Row Echelon Form & Rank of a Matrix — Complete Engineering Math Guide',
    resourceType: 'youtube',
    youtubeVideoId: '1_6rA7F0C7c',
    url: 'https://www.youtube.com/watch?v=1_6rA7F0C7c',
    durationMinutes: 14,
    provider: 'Neso Academy',
    summary: 'Step-by-step Gaussian elimination and Rouché–Capelli consistency check for VTU BMATS101.',
  },
  {
    slug: 'res-bmats101-eigen',
    conceptSlug: 'bmats101-eigenvalues',
    title: 'Eigenvalues, Eigenvectors & Cayley-Hamilton Visualized',
    resourceType: 'youtube',
    youtubeVideoId: 'PFDu9oVAE-g',
    url: 'https://www.youtube.com/watch?v=PFDu9oVAE-g',
    durationMinutes: 17,
    provider: '3Blue1Brown',
    summary: 'Geometric intuition behind invariant directions, trace/determinant shortcuts, and characteristic polynomials.',
  },
  {
    slug: 'res-bmats101-taylor',
    conceptSlug: 'bmats101-taylor-series',
    title: 'Taylor & Maclaurin Series Visual Intuition',
    resourceType: 'youtube',
    youtubeVideoId: '3d6DsjIBzJ4',
    url: 'https://www.youtube.com/watch?v=3d6DsjIBzJ4',
    durationMinutes: 22,
    provider: '3Blue1Brown',
    summary: 'Why local polynomial approximations govern calculus, Newton methods, and ML optimization.',
  },
  {
    slug: 'res-bmats101-mod',
    conceptSlug: 'bmats101-modular-arithmetic',
    title: 'Modular Arithmetic, Extended Euclid & Fermat Little Theorem',
    resourceType: 'youtube',
    youtubeVideoId: 'EYo1K9S5G0g',
    url: 'https://www.youtube.com/watch?v=EYo1K9S5G0g',
    durationMinutes: 15,
    provider: 'Neso Academy',
    summary: 'Essential number theory toolkit for VTU discrete math and cryptography.',
  },
  {
    slug: 'res-bmats201-vec',
    conceptSlug: 'bmats201-vector-fields',
    title: 'Divergence, Curl & Gradient Explained Intuitively',
    resourceType: 'youtube',
    youtubeVideoId: 'rB83DpBJQsE',
    url: 'https://www.youtube.com/watch?v=rB83DpBJQsE',
    durationMinutes: 15,
    provider: '3Blue1Brown',
    summary: 'Visual vector calculus connecting gradient ascent/descent to physical flux and rotation.',
  },
  {
    slug: 'res-bmats201-num',
    conceptSlug: 'bmats201-numerical-roots',
    title: 'Newton-Raphson Method & Convergence Pitfalls',
    resourceType: 'youtube',
    youtubeVideoId: '1uN8cAZJsbc',
    url: 'https://www.youtube.com/watch?v=1uN8cAZJsbc',
    durationMinutes: 11,
    provider: 'Gate Smashers',
    summary: 'Worked VTU exam problems on tangent root approximation and Simpson quadrature.',
  },
  {
    slug: 'res-bcs301-bayes',
    conceptSlug: 'bcs301-probability-bayes',
    title: 'Bayes Theorem & Conditional Probability — Visual Proof',
    resourceType: 'youtube',
    youtubeVideoId: 'HZGCoVF3YvM',
    url: 'https://www.youtube.com/watch?v=HZGCoVF3YvM',
    durationMinutes: 15,
    provider: '3Blue1Brown',
    summary: 'Updates prior intuition using evidence areas so you never confuse P(A|B) with P(B|A).',
  },
  {
    slug: 'res-bcs301-rv',
    conceptSlug: 'bcs301-random-variables',
    title: 'Poisson, Binomial & Normal Distributions Compared',
    resourceType: 'youtube',
    youtubeVideoId: 'rzFX5NWojp0',
    url: 'https://www.youtube.com/watch?v=rzFX5NWojp0',
    durationMinutes: 13,
    provider: 'StatQuest',
    summary: 'Clear breakdown of mean, variance, and Z-score standardization for VTU BCS301.',
  },
  {
    slug: 'res-bcs301-markov',
    conceptSlug: 'bcs301-markov-chains',
    title: 'Markov Chains & Steady-State Transition Matrices',
    resourceType: 'youtube',
    youtubeVideoId: 'i3AkTO9HLXo',
    url: 'https://www.youtube.com/watch?v=i3AkTO9HLXo',
    durationMinutes: 16,
    provider: 'Normalized Nerd',
    summary: 'Solving πP = π and understanding stochastic matrices step by step.',
  },
  {
    slug: 'res-bcs304-stacks',
    conceptSlug: 'bcs304-stacks-queues',
    title: 'Infix to Postfix & Circular Queues in C/Data Structures',
    resourceType: 'youtube',
    youtubeVideoId: 'jos1Flt21is',
    url: 'https://www.youtube.com/watch?v=jos1Flt21is',
    durationMinutes: 18,
    provider: "Jenny's Lectures",
    summary: 'Complete dry-run stack trace for VTU BCS304 Module 2 exam problems.',
  },
  {
    slug: 'res-bcs304-bst',
    conceptSlug: 'bcs304-recursion-trees',
    title: 'Binary Search Trees & Recursive Traversals',
    resourceType: 'youtube',
    youtubeVideoId: 'cySVGm65F3s',
    url: 'https://www.youtube.com/watch?v=cySVGm65F3s',
    durationMinutes: 16,
    provider: 'Abdul Bari',
    summary: 'Understanding BST subtree invariants, deletion cases, and inorder sorting.',
  },
  {
    slug: 'res-bcs304-graphs',
    conceptSlug: 'bcs304-graphs-traversal',
    title: 'BFS & DFS Graph Traversals Explained',
    resourceType: 'youtube',
    youtubeVideoId: 'pcKY4hjDrxk',
    url: 'https://www.youtube.com/watch?v=pcKY4hjDrxk',
    durationMinutes: 18,
    provider: 'Abdul Bari',
    summary: 'Queue vs stack graph exploration, spanning trees, and O(V + E) analysis.',
  },
  {
    slug: 'res-bcs401-master',
    conceptSlug: 'bcs401-asymptotic-recurrences',
    title: 'Master Theorem & Recurrence Tree Method',
    resourceType: 'youtube',
    youtubeVideoId: 'OynWkEj0S-s',
    url: 'https://www.youtube.com/watch?v=OynWkEj0S-s',
    durationMinutes: 20,
    provider: 'Abdul Bari',
    summary: 'All three cases of the Master Theorem with worked VTU BCS401 recurrence proofs.',
  },
  {
    slug: 'res-bcs401-greedy',
    conceptSlug: 'bcs401-greedy-graphs',
    title: 'Dijkstra Shortest Path & Why Negative Edges Fail',
    resourceType: 'youtube',
    youtubeVideoId: 'XB4MIexjvY0',
    url: 'https://www.youtube.com/watch?v=XB4MIexjvY0',
    durationMinutes: 19,
    provider: 'Abdul Bari',
    summary: 'Edge relaxation trace, Kruskal MST comparison, and negative weight counterexamples.',
  },
  {
    slug: 'res-bcs401-dp',
    conceptSlug: 'bcs401-dynamic-programming',
    title: 'Dynamic Programming — 0/1 Knapsack Tabulation & Recursion Trees',
    resourceType: 'youtube',
    youtubeVideoId: 'nLmhmB6NzcM',
    url: 'https://www.youtube.com/watch?v=nLmhmB6NzcM',
    durationMinutes: 21,
    provider: 'Abdul Bari',
    summary: 'How overlapping recursion trees turn into bottom-up DP tables.',
  },
  {
    slug: 'res-bcs403-er',
    conceptSlug: 'bcs403-er-relational',
    title: 'ER Diagram to Relational Schema Conversion Rules',
    resourceType: 'youtube',
    youtubeVideoId: 'wOD02sezmX8',
    url: 'https://www.youtube.com/watch?v=wOD02sezmX8',
    durationMinutes: 16,
    provider: 'Gate Smashers',
    summary: 'Mapping 1:1, 1:N, M:N, and weak entity sets cleanly for VTU DBMS.',
  },
  {
    slug: 'res-bcs403-sql',
    conceptSlug: 'bcs403-sql-joins',
    title: 'SQL Joins, GROUP BY & HAVING Execution Order',
    resourceType: 'youtube',
    youtubeVideoId: '9yeOJ0ZMUYw',
    url: 'https://www.youtube.com/watch?v=9yeOJ0ZMUYw',
    durationMinutes: 14,
    provider: 'Gate Smashers',
    summary: 'Visualizing inner/left joins and avoiding common WHERE vs HAVING mistakes.',
  },
  {
    slug: 'res-bcs403-norm',
    conceptSlug: 'bcs403-normalization',
    title: 'Normalization: 1NF, 2NF, 3NF & BCNF with Candidate Keys',
    resourceType: 'youtube',
    youtubeVideoId: 'ABwD8IYByfk',
    url: 'https://www.youtube.com/watch?v=ABwD8IYByfk',
    durationMinutes: 19,
    provider: 'Gate Smashers',
    summary: 'Finding attribute closures and decomposing transitive/partial FDs cleanly.',
  },
  {
    slug: 'res-bcs503-dfa',
    conceptSlug: 'bcs503-dfa-nfa',
    title: 'DFA, NFA & Why aⁿbⁿ Is Not Regular',
    resourceType: 'youtube',
    youtubeVideoId: 'Qa6csfkK7_I',
    url: 'https://www.youtube.com/watch?v=Qa6csfkK7_I',
    durationMinutes: 15,
    provider: 'Neso Academy',
    summary: 'State transitions, subset construction, and Pumping Lemma intuition.',
  },
  {
    slug: 'res-bcs503-pda',
    conceptSlug: 'bcs503-cfg-pda',
    title: 'Pushdown Automata (PDA) & Context-Free Grammars',
    resourceType: 'youtube',
    youtubeVideoId: 'bQ2fM4lQ6b4',
    url: 'https://www.youtube.com/watch?v=bQ2fM4lQ6b4',
    durationMinutes: 17,
    provider: 'Neso Academy',
    summary: 'Designing stack push/pop automata for balanced context-free languages.',
  },
  {
    slug: 'res-bcs503-tm',
    conceptSlug: 'bcs503-turing-decidability',
    title: 'Turing Machines & Undecidability of the Halting Problem',
    resourceType: 'youtube',
    youtubeVideoId: '92WHN-pAFCs',
    url: 'https://www.youtube.com/watch?v=92WHN-pAFCs',
    durationMinutes: 12,
    provider: 'Udacity / CS Theory',
    summary: 'Diagonalization proof and decidable vs recognizable language classes.',
  },
  {
    slug: 'res-bcs602-gd',
    conceptSlug: 'bcs602-gradient-descent',
    title: 'Gradient Descent, Step-by-Step Optimization Intuition',
    resourceType: 'youtube',
    youtubeVideoId: 'sDv4f4s2SB8',
    url: 'https://www.youtube.com/watch?v=sDv4f4s2SB8',
    durationMinutes: 23,
    provider: 'StatQuest',
    summary: 'How derivatives guide step sizes toward minimum MSE loss without overshooting.',
  },
  {
    slug: 'res-bcs602-bayes',
    conceptSlug: 'bcs602-bayes-trees',
    title: 'Naive Bayes & Decision Tree Information Gain',
    resourceType: 'youtube',
    youtubeVideoId: 'O2L2Uv9pdDA',
    url: 'https://www.youtube.com/watch?v=O2L2Uv9pdDA',
    durationMinutes: 16,
    provider: 'StatQuest',
    summary: 'Understanding Laplace smoothing and entropy split calculations for VTU BCS602.',
  },
  {
    slug: 'res-bcs602-nn',
    conceptSlug: 'bcs602-neural-backprop',
    title: 'Backpropagation Calculus & Vanishing Gradients',
    resourceType: 'youtube',
    youtubeVideoId: 'tIeHLnjs5U8',
    url: 'https://www.youtube.com/watch?v=tIeHLnjs5U8',
    durationMinutes: 14,
    provider: '3Blue1Brown',
    summary: 'Visualizing multivariable chain rule flow across deep neural layers.',
  },
  {
    slug: 'res-bcs703-aes',
    conceptSlug: 'bcs703-aes-symmetric',
    title: 'AES Encryption & Block Modes (ECB vs CBC vs CTR)',
    resourceType: 'youtube',
    youtubeVideoId: 'O4xNJsjtN6E',
    url: 'https://www.youtube.com/watch?v=O4xNJsjtN6E',
    durationMinutes: 14,
    provider: 'Computerphile',
    summary: 'Why ECB leaks block patterns and how modern modes ensure semantic security.',
  },
  {
    slug: 'res-bcs703-rsa',
    conceptSlug: 'bcs703-rsa-pkc',
    title: 'RSA Public-Key Encryption & Euler Totient Worked Example',
    resourceType: 'youtube',
    youtubeVideoId: '4zahvcJ9glg',
    url: 'https://www.youtube.com/watch?v=4zahvcJ9glg',
    durationMinutes: 15,
    provider: 'Gate Smashers',
    summary: 'Complete RSA key generation (p, q, φ(n), e, d) for VTU BCS703.',
  },
  {
    slug: 'res-bcs703-tls',
    conceptSlug: 'bcs703-tls-auth',
    title: 'Digital Signatures & TLS Handshake Explained',
    resourceType: 'youtube',
    youtubeVideoId: 's22eJ1eVLTU',
    url: 'https://www.youtube.com/watch?v=s22eJ1eVLTU',
    durationMinutes: 13,
    provider: 'Computerphile',
    summary: 'How asymmetric signing and ephemeral Diffie-Hellman protect web sessions.',
  },
];

let seedPromise: Promise<void> | null = null;

export async function ensureVtuCurriculumSeeded(): Promise<void> {
  if (seedPromise) {
    return seedPromise;
  }

  seedPromise = (async () => {
    try {
      // Quick check: if subjects and questions already exist, skip full upsert
      const [{ count }] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(subjects);
      if (count >= VTU_SUBJECTS.length) {
        return;
      }

      const subjectIdByCode = new Map<string, string>();
      for (const s of VTU_SUBJECTS) {
        const [inserted] = await db
          .insert(subjects)
          .values(s)
          .onConflictDoUpdate({
            target: subjects.code,
            set: {
              name: s.name,
              description: s.description,
              semester: s.semester,
              academicYear: s.academicYear,
              examYearsCovered: s.examYearsCovered,
            },
          })
          .returning();
        subjectIdByCode.set(s.code, inserted.id);
      }

      const conceptIdBySlug = new Map<string, string>();
      for (const c of VTU_CONCEPTS) {
        const subjectId = subjectIdByCode.get(c.subjectCode);
        if (!subjectId) continue;

        const [inserted] = await db
          .insert(concepts)
          .values({
            slug: c.slug,
            subjectId,
            conceptName: c.conceptName,
            moduleNumber: c.moduleNumber,
            description: c.description,
            difficultyLevel: c.difficultyLevel,
            learningObjectives: c.learningObjectives,
            keyFormula: c.keyFormula,
            refresherSummary: c.refresherSummary,
            orderIndex: c.orderIndex,
          })
          .onConflictDoUpdate({
            target: concepts.slug,
            set: {
              conceptName: c.conceptName,
              description: c.description,
              learningObjectives: c.learningObjectives,
              keyFormula: c.keyFormula,
              refresherSummary: c.refresherSummary,
            },
          })
          .returning();
        conceptIdBySlug.set(c.slug, inserted.id);
      }

      for (const p of VTU_PREREQUISITES) {
        const conceptId = conceptIdBySlug.get(p.conceptSlug);
        const prerequisiteConceptId = conceptIdBySlug.get(p.prerequisiteSlug);
        if (!conceptId || !prerequisiteConceptId) continue;

        await db
          .insert(prerequisites)
          .values({
            conceptId,
            prerequisiteConceptId,
            relationship: p.relationship,
            weight: p.weight,
          })
          .onConflictDoNothing();
      }

      const allQuestions = [...VTU_QUESTIONS, ...EXTRA_PRACTICE_QUESTIONS];
      for (const q of allQuestions) {
        const conceptId = conceptIdBySlug.get(q.conceptSlug);
        if (!conceptId) continue;

        await db
          .insert(questions)
          .values({
            slug: q.slug,
            conceptId,
            questionType: q.questionType,
            vtuExamCycle: q.vtuExamCycle,
            prompt: q.prompt,
            codeOrFormula: q.codeOrFormula ?? null,
            options: q.options,
            explanation: q.explanation,
            difficulty: q.difficulty,
          })
          .onConflictDoUpdate({
            target: questions.slug,
            set: {
              prompt: q.prompt,
              options: q.options,
              explanation: q.explanation,
              vtuExamCycle: q.vtuExamCycle,
            },
          });
      }

      for (const r of VTU_RESOURCES) {
        const conceptId = conceptIdBySlug.get(r.conceptSlug);
        if (!conceptId) continue;

        await db
          .insert(learningResources)
          .values({
            slug: r.slug,
            conceptId,
            title: r.title,
            resourceType: r.resourceType,
            youtubeVideoId: r.youtubeVideoId ?? null,
            url: r.url,
            durationMinutes: r.durationMinutes,
            provider: r.provider,
            summary: r.summary,
          })
          .onConflictDoUpdate({
            target: learningResources.slug,
            set: {
              title: r.title,
              url: r.url,
              summary: r.summary,
            },
          });
      }
    } catch (err) {
      seedPromise = null;
      console.error('VTU curriculum seeding failed:', err);
      throw err;
    }
  })();

  return seedPromise;
}
