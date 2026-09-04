/**
 * Lifecycle test dataset: 20 problems with varied solution quality + mock AI outputs.
 * Only the OpenAI boundary is mocked; production pipeline handles the rest.
 */
import type { AiEvaluationOutput } from "../../../src/schemas/evaluation.js";
import { buildMockAiEvaluation } from "../../lifecycle/mock-ai-factory.js";

export type LifecycleQuestion = {
  number: number;
  slug: string;
  title: string;
  difficulty: "easy" | "medium" | "hard";
  url: string;
  description: string;
  constraints: string;
  language: string;
  code: string;
  /** Cosmetically different code for duplicate re-submit (Two Sum only) */
  duplicateCode?: string;
  expectedTopics: string[];
  /** Topics that must NOT gain evidence from this question */
  irrelevantTopics: string[];
  quality:
    | "excellent"
    | "good"
    | "bruteforce"
    | "buggy"
    | "incorrect"
    | "suboptimal-space"
    | "partial";
  expected: {
    time_complexity: string[];
    space_complexity: string[];
    min_correctness?: number;
    max_correctness?: number;
    min_time_efficiency?: number;
    max_time_efficiency?: number;
    min_optimality?: number;
    max_optimality?: number;
    must_have_errors?: boolean;
    error_types_any_of?: string[];
    /** Topic mastery ceilings / floors for assertions */
    topic_mastery?: Record<
      string,
      { min?: number; max?: number }
    >;
  };
  ai: AiEvaluationOutput;
};

const IRRELEVANT_DP = ["dynamic-programming", "backtracking", "graph"];
const IRRELEVANT_GRAPH = ["dynamic-programming", "binary-search", "heap"];

export const LIFECYCLE_QUESTIONS: LifecycleQuestion[] = [
  // ─── 1. Two Sum — excellent hash map ───────────────────────────────────
  {
    number: 1,
    slug: "two-sum",
    title: "Two Sum",
    difficulty: "easy",
    url: "https://leetcode.com/problems/two-sum/",
    description:
      "Given an array of integers nums and an integer target, return indices of the two numbers such that they add up to target. You may assume each input has exactly one solution, and you may not use the same element twice.",
    constraints: "2 <= nums.length <= 10^4. -10^9 <= nums[i], target <= 10^9. Exactly one solution.",
    language: "python",
    code: `def twoSum(nums, target):
    seen = {}
    for i, n in enumerate(nums):
        need = target - n
        if need in seen:
            return [seen[need], i]
        seen[n] = i
    return []
`,
    duplicateCode: `def twoSum(nums, target):
    lookup = {}
    for index, number in enumerate(nums):
        difference = target - number
        if difference in lookup:
            return [lookup[difference], index]
        lookup[number] = index
    return []
`,
    expectedTopics: ["arrays", "hash-table"],
    irrelevantTopics: ["dynamic-programming", "graph", "tree", "backtracking"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(n)", "O(N)"],
      space_complexity: ["O(n)", "O(N)"],
      min_correctness: 0.9,
      min_time_efficiency: 0.9,
      min_optimality: 0.9,
      topic_mastery: {
        "hash-table": { min: 0.85 },
        arrays: { min: 0.8 },
      },
    },
    ai: buildMockAiEvaluation({
      title: "Two Sum",
      url: "https://leetcode.com/problems/two-sum/",
      difficulty: "easy",
      description_summary: "Find two indices that sum to target using one pass",
      constraints_summary: ["n in [2, 1e4]", "exactly one solution"],
      correctness: 1.0,
      algorithm: 0.96,
      data_structure: 0.98,
      time_efficiency: 1.0,
      space_efficiency: 0.88,
      optimality: 0.98,
      edge_cases: 0.9,
      estimated_time: "O(n)",
      optimal_time: "O(n)",
      estimated_space: "O(n)",
      optimal_space: "O(n)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "hash-table",
          relevance_weight: 1.0,
          mastery_score: 0.96,
          difficulty_weight: 0.35,
          evidence: "One-pass complement hash map",
          strengths: ["correct complement lookup", "single pass"],
        },
        {
          topic: "arrays",
          relevance_weight: 0.85,
          mastery_score: 0.91,
          difficulty_weight: 0.25,
          evidence: "Index iteration over array",
          strengths: ["correct indexing"],
        },
      ],
      summary: "Excellent optimal hash-map solution.",
      done_well: ["O(n) one-pass", "Clean hash map usage"],
    }),
  },

  // ─── 2. Valid Parentheses — correct stack ──────────────────────────────
  {
    number: 2,
    slug: "valid-parentheses",
    title: "Valid Parentheses",
    difficulty: "easy",
    url: "https://leetcode.com/problems/valid-parentheses/",
    description:
      "Given a string s containing just the characters '(', ')', '{', '}', '[' and ']', determine if the input string is valid. Open brackets must be closed in the correct order.",
    constraints: "1 <= s.length <= 10^4. s consists of parentheses only.",
    language: "python",
    code: `def isValid(s):
    stack = []
    pairs = {')': '(', ']': '[', '}': '{'}
    for ch in s:
        if ch in pairs:
            if not stack or stack[-1] != pairs[ch]:
                return False
            stack.pop()
        else:
            stack.append(ch)
    return len(stack) == 0
`,
    expectedTopics: ["stack", "strings"],
    irrelevantTopics: IRRELEVANT_DP,
    quality: "excellent",
    expected: {
      time_complexity: ["O(n)", "O(N)"],
      space_complexity: ["O(n)", "O(N)"],
      min_correctness: 0.9,
      topic_mastery: { stack: { min: 0.85 } },
    },
    ai: buildMockAiEvaluation({
      title: "Valid Parentheses",
      url: "https://leetcode.com/problems/valid-parentheses/",
      difficulty: "easy",
      description_summary: "Validate bracket matching with a stack",
      correctness: 1.0,
      algorithm: 0.95,
      data_structure: 0.97,
      time_efficiency: 1.0,
      space_efficiency: 0.9,
      estimated_time: "O(n)",
      optimal_time: "O(n)",
      estimated_space: "O(n)",
      optimal_space: "O(n)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "stack",
          relevance_weight: 1.0,
          mastery_score: 0.95,
          difficulty_weight: 0.35,
          evidence: "Classic stack matching of brackets",
          strengths: ["correct LIFO usage"],
        },
        {
          topic: "strings",
          relevance_weight: 0.55,
          mastery_score: 0.8,
          difficulty_weight: 0.2,
          evidence: "Character iteration",
        },
      ],
      summary: "Correct stack-based parentheses validation.",
    }),
  },

  // ─── 3. Binary Search — boundary bug ───────────────────────────────────
  {
    number: 3,
    slug: "binary-search",
    title: "Binary Search",
    difficulty: "easy",
    url: "https://leetcode.com/problems/binary-search/",
    description:
      "Given an array of integers nums which is sorted in ascending order, and an integer target, write a function to search target in nums. If target exists, then return its index. Otherwise, return -1. Must be O(log n).",
    constraints: "1 <= nums.length <= 10^4. All integers unique. nums is sorted ascending.",
    language: "python",
    code: `def search(nums, target):
    lo, hi = 0, len(nums) - 1
    while lo < hi:  # bug: should be lo <= hi
        mid = (lo + hi) // 2
        if nums[mid] == target:
            return mid
        elif nums[mid] < target:
            lo = mid + 1
        else:
            hi = mid - 1
    return -1
`,
    expectedTopics: ["binary-search", "arrays"],
    irrelevantTopics: ["dynamic-programming", "graph", "heap"],
    quality: "buggy",
    expected: {
      time_complexity: ["O(log n)", "O(log N)", "O(logn)"],
      space_complexity: ["O(1)"],
      max_correctness: 0.7,
      must_have_errors: true,
      error_types_any_of: ["incorrect-boundary", "off-by-one", "wrong-answer", "missing-edge-case"],
      topic_mastery: {
        "binary-search": { max: 0.75 },
      },
    },
    ai: buildMockAiEvaluation({
      title: "Binary Search",
      url: "https://leetcode.com/problems/binary-search/",
      difficulty: "easy",
      description_summary: "Classic binary search with off-by-one loop bound",
      correctness: 0.55,
      correctness_reason: "Fails when target is at last index due to while lo < hi",
      algorithm: 0.75,
      data_structure: 0.85,
      edge_cases: 0.4,
      time_efficiency: 0.9,
      space_efficiency: 1.0,
      optimality: 0.7,
      estimated_time: "O(log n)",
      optimal_time: "O(log n)",
      estimated_space: "O(1)",
      optimal_space: "O(1)",
      known_pattern: true,
      is_optimal: false,
      errors: [
        {
          type: "incorrect-boundary",
          severity: 0.75,
          description: "Loop uses lo < hi instead of lo <= hi, missing final element check",
          topics_affected: ["binary-search", "edge-cases"],
        },
        {
          type: "off-by-one",
          severity: 0.65,
          description: "Off-by-one in binary search termination",
          topics_affected: ["binary-search"],
        },
      ],
      topics: [
        {
          topic: "binary-search",
          relevance_weight: 1.0,
          mastery_score: 0.55,
          difficulty_weight: 0.4,
          evidence: "Attempted binary search but incorrect loop bound",
          mistakes: ["while lo < hi misses last element"],
          strengths: ["correct mid calculation direction"],
        },
        {
          topic: "arrays",
          relevance_weight: 0.5,
          mastery_score: 0.7,
          difficulty_weight: 0.2,
          evidence: "Index access on sorted array",
        },
      ],
      summary: "Binary search structure present but boundary bug reduces correctness.",
      improve: ["Use lo <= hi", "Test when target is first/last element"],
    }),
  },

  // ─── 4. Best Time to Buy and Sell Stock — O(n²) brute force ────────────
  {
    number: 4,
    slug: "best-time-to-buy-and-sell-stock",
    title: "Best Time to Buy and Sell Stock",
    difficulty: "easy",
    url: "https://leetcode.com/problems/best-time-to-buy-and-sell-stock/",
    description:
      "You are given an array prices where prices[i] is the price of a given stock on the ith day. Maximize profit by choosing a single day to buy and a different day in the future to sell. Return max profit, or 0 if no profit.",
    constraints: "1 <= prices.length <= 10^5. 0 <= prices[i] <= 10^4.",
    language: "python",
    code: `def maxProfit(prices):
    best = 0
    n = len(prices)
    for i in range(n):
        for j in range(i + 1, n):
            best = max(best, prices[j] - prices[i])
    return best
`,
    expectedTopics: ["arrays"],
    irrelevantTopics: ["dynamic-programming", "graph", "tree"],
    quality: "bruteforce",
    expected: {
      time_complexity: ["O(n^2)", "O(n²)", "O(N^2)"],
      space_complexity: ["O(1)"],
      min_correctness: 0.85,
      max_time_efficiency: 0.45,
      max_optimality: 0.45,
      topic_mastery: {
        arrays: { min: 0.5 },
        greedy: { max: 0.45 },
      },
    },
    ai: buildMockAiEvaluation({
      title: "Best Time to Buy and Sell Stock",
      url: "https://leetcode.com/problems/best-time-to-buy-and-sell-stock/",
      difficulty: "easy",
      description_summary: "Max single-transaction stock profit via brute force pairs",
      correctness: 0.95,
      algorithm: 0.35,
      data_structure: 0.7,
      time_efficiency: 0.25,
      space_efficiency: 1.0,
      optimality: 0.2,
      edge_cases: 0.85,
      bruteforce: true,
      underengineering: true,
      is_optimal: false,
      known_pattern: false,
      estimated_time: "O(n^2)",
      optimal_time: "O(n)",
      estimated_space: "O(1)",
      optimal_space: "O(1)",
      complexity_reasoning: "Nested loops over all buy/sell pairs; optimal is one-pass min tracking",
      topics: [
        {
          topic: "arrays",
          relevance_weight: 0.9,
          mastery_score: 0.7,
          difficulty_weight: 0.3,
          evidence: "Nested iteration over prices array",
          strengths: ["correct profit calculation"],
          mistakes: ["quadratic scan instead of linear min-so-far"],
        },
        {
          topic: "greedy",
          relevance_weight: 0.4,
          mastery_score: 0.25,
          difficulty_weight: 0.35,
          evidence: "Did not demonstrate greedy one-pass min tracking",
          mistakes: ["brute force instead of greedy"],
        },
        {
          topic: "optimization",
          relevance_weight: 0.55,
          mastery_score: 0.2,
          difficulty_weight: 0.4,
          evidence: "No optimization applied; O(n^2) under n=1e5 constraints",
          mistakes: ["missed O(n) solution"],
        },
      ],
      summary: "Correct brute force but far from optimal under constraints.",
      better_approach: "Track minimum price so far and max profit in one O(n) pass.",
      improve: ["Use greedy min-so-far", "Avoid O(n^2) under large n"],
      practice: ["greedy", "optimization"],
    }),
  },

  // ─── 5. Longest Substring Without Repeating — good sliding window ─────
  {
    number: 5,
    slug: "longest-substring-without-repeating-characters",
    title: "Longest Substring Without Repeating Characters",
    difficulty: "medium",
    url: "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
    description:
      "Given a string s, find the length of the longest substring without repeating characters.",
    constraints: "0 <= s.length <= 5 * 10^4. s consists of English letters, digits, symbols and spaces.",
    language: "python",
    code: `def lengthOfLongestSubstring(s):
    last = {}
    left = 0
    best = 0
    for right, ch in enumerate(s):
        if ch in last and last[ch] >= left:
            left = last[ch] + 1
        last[ch] = right
        best = max(best, right - left + 1)
    return best
`,
    expectedTopics: ["sliding-window", "hash-table", "strings"],
    irrelevantTopics: ["dynamic-programming", "graph", "heap"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(n)", "O(N)"],
      space_complexity: ["O(min(n, charset))", "O(k)", "O(n)", "O(N)"],
      min_correctness: 0.9,
      topic_mastery: { "sliding-window": { min: 0.85 } },
    },
    ai: buildMockAiEvaluation({
      title: "Longest Substring Without Repeating Characters",
      url: "https://leetcode.com/problems/longest-substring-without-repeating-characters/",
      difficulty: "medium",
      description_summary: "Sliding window with last-seen index map",
      correctness: 1.0,
      algorithm: 0.95,
      data_structure: 0.93,
      time_efficiency: 0.98,
      space_efficiency: 0.88,
      optimality: 0.95,
      estimated_time: "O(n)",
      optimal_time: "O(n)",
      estimated_space: "O(k)",
      optimal_space: "O(k)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "sliding-window",
          relevance_weight: 1.0,
          mastery_score: 0.94,
          difficulty_weight: 0.6,
          evidence: "Correct left pointer advance on repeat",
          strengths: ["window invariant maintained"],
        },
        {
          topic: "hash-table",
          relevance_weight: 0.85,
          mastery_score: 0.9,
          difficulty_weight: 0.45,
          evidence: "Last-seen character index map",
        },
        {
          topic: "strings",
          relevance_weight: 0.7,
          mastery_score: 0.88,
          difficulty_weight: 0.35,
          evidence: "Character stream processing",
        },
      ],
      summary: "Strong sliding-window solution.",
    }),
  },

  // ─── 6. Product of Array Except Self — good prefix/suffix ──────────────
  {
    number: 6,
    slug: "product-of-array-except-self",
    title: "Product of Array Except Self",
    difficulty: "medium",
    url: "https://leetcode.com/problems/product-of-array-except-self/",
    description:
      "Given an integer array nums, return an array answer such that answer[i] is equal to the product of all elements of nums except nums[i]. Must run in O(n) without division.",
    constraints: "2 <= nums.length <= 10^5. Product fits in 32-bit integer.",
    language: "python",
    code: `def productExceptSelf(nums):
    n = len(nums)
    out = [1] * n
    left = 1
    for i in range(n):
        out[i] = left
        left *= nums[i]
    right = 1
    for i in range(n - 1, -1, -1):
        out[i] *= right
        right *= nums[i]
    return out
`,
    expectedTopics: ["arrays", "prefix-sum"],
    irrelevantTopics: ["graph", "dynamic-programming", "tree"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(n)", "O(N)"],
      space_complexity: ["O(1)", "O(n)", "O(N)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Product of Array Except Self",
      url: "https://leetcode.com/problems/product-of-array-except-self/",
      difficulty: "medium",
      description_summary: "Prefix and suffix products without division",
      correctness: 1.0,
      algorithm: 0.96,
      time_efficiency: 1.0,
      space_efficiency: 0.95,
      optimality: 0.97,
      estimated_time: "O(n)",
      optimal_time: "O(n)",
      estimated_space: "O(1)",
      optimal_space: "O(1)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "prefix-sum",
          relevance_weight: 0.95,
          mastery_score: 0.93,
          difficulty_weight: 0.55,
          evidence: "Left-running product as prefix",
          strengths: ["prefix product pattern"],
        },
        {
          topic: "suffix-sum",
          relevance_weight: 0.85,
          mastery_score: 0.92,
          difficulty_weight: 0.55,
          evidence: "Right-running product as suffix",
        },
        {
          topic: "arrays",
          relevance_weight: 0.8,
          mastery_score: 0.9,
          difficulty_weight: 0.4,
          evidence: "In-place output array accumulation",
        },
      ],
      summary: "Optimal two-pass prefix/suffix product solution.",
    }),
  },

  // ─── 7. Merge Intervals — good sorting ─────────────────────────────────
  {
    number: 7,
    slug: "merge-intervals",
    title: "Merge Intervals",
    difficulty: "medium",
    url: "https://leetcode.com/problems/merge-intervals/",
    description:
      "Given an array of intervals where intervals[i] = [starti, endi], merge all overlapping intervals and return an array of the non-overlapping intervals that cover all the intervals in the input.",
    constraints: "1 <= intervals.length <= 10^4. intervals[i].length == 2.",
    language: "python",
    code: `def merge(intervals):
    intervals.sort(key=lambda x: x[0])
    merged = [intervals[0]]
    for start, end in intervals[1:]:
        if start <= merged[-1][1]:
            merged[-1][1] = max(merged[-1][1], end)
        else:
            merged.append([start, end])
    return merged
`,
    expectedTopics: ["intervals", "sorting"],
    irrelevantTopics: ["dynamic-programming", "graph", "heap"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(n log n)", "O(N log N)"],
      space_complexity: ["O(n)", "O(N)", "O(1)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Merge Intervals",
      url: "https://leetcode.com/problems/merge-intervals/",
      difficulty: "medium",
      description_summary: "Sort by start and merge overlapping ranges",
      correctness: 1.0,
      algorithm: 0.94,
      time_efficiency: 0.95,
      space_efficiency: 0.9,
      estimated_time: "O(n log n)",
      optimal_time: "O(n log n)",
      estimated_space: "O(n)",
      optimal_space: "O(n)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "intervals",
          relevance_weight: 1.0,
          mastery_score: 0.93,
          difficulty_weight: 0.55,
          evidence: "Correct overlap merge logic",
          strengths: ["merge on start <= prev end"],
        },
        {
          topic: "merge-intervals",
          relevance_weight: 0.95,
          mastery_score: 0.93,
          difficulty_weight: 0.55,
          evidence: "Standard merge-intervals pattern",
        },
        {
          topic: "sorting",
          relevance_weight: 0.75,
          mastery_score: 0.88,
          difficulty_weight: 0.35,
          evidence: "Sort by start time",
        },
      ],
      summary: "Correct and optimal merge-intervals solution.",
    }),
  },

  // ─── 8. Number of Islands — incorrect (forgot to mark visited) ─────────
  {
    number: 8,
    slug: "number-of-islands",
    title: "Number of Islands",
    difficulty: "medium",
    url: "https://leetcode.com/problems/number-of-islands/",
    description:
      "Given an m x n 2D binary grid which represents a map of '1's (land) and '0's (water), return the number of islands. An island is surrounded by water and formed by connecting adjacent lands horizontally or vertically.",
    constraints: "m == grid.length. n == grid[i].length. 1 <= m, n <= 300.",
    language: "python",
    code: `def numIslands(grid):
    if not grid:
        return 0
    rows, cols = len(grid), len(grid[0])
    def dfs(r, c):
        if r < 0 or c < 0 or r >= rows or c >= cols or grid[r][c] != '1':
            return
        # BUG: forgot to mark visited — will infinite recurse / wrong count
        dfs(r + 1, c)
        dfs(r - 1, c)
        dfs(r, c + 1)
        dfs(r, c - 1)
    count = 0
    for i in range(rows):
        for j in range(cols):
            if grid[i][j] == '1':
                dfs(i, j)
                count += 1
    return count
`,
    expectedTopics: ["graph", "depth-first-search", "matrix"],
    irrelevantTopics: ["binary-search", "heap", "dynamic-programming"],
    quality: "incorrect",
    expected: {
      time_complexity: ["O(m*n)", "O(mn)", "O(m × n)", "O(n*m)"],
      space_complexity: ["O(m*n)", "O(mn)", "O(m × n)", "O(n)"],
      max_correctness: 0.4,
      must_have_errors: true,
      error_types_any_of: [
        "incorrect-algorithm",
        "runtime-error",
        "missing-edge-case",
        "recursion-depth",
        "wrong-answer",
      ],
      topic_mastery: {
        "depth-first-search": { max: 0.55 },
        graph: { max: 0.55 },
      },
    },
    ai: buildMockAiEvaluation({
      title: "Number of Islands",
      url: "https://leetcode.com/problems/number-of-islands/",
      difficulty: "medium",
      description_summary: "DFS island count but missing visited mark",
      correctness: 0.15,
      correctness_reason: "Never marks land as visited; infinite recursion and wrong counts",
      algorithm: 0.4,
      data_structure: 0.55,
      edge_cases: 0.2,
      time_efficiency: 0.3,
      space_efficiency: 0.4,
      optimality: 0.25,
      estimated_time: "O(m*n)",
      optimal_time: "O(m*n)",
      estimated_space: "O(m*n)",
      optimal_space: "O(m*n)",
      is_optimal: false,
      known_pattern: true,
      errors: [
        {
          type: "incorrect-algorithm",
          severity: 0.9,
          description: "DFS does not mark visited cells (grid[r][c] = '0')",
          topics_affected: ["depth-first-search", "graph"],
        },
        {
          type: "recursion-depth",
          severity: 0.85,
          description: "Infinite recursion on land cells",
          topics_affected: ["depth-first-search", "recursion"],
        },
        {
          type: "runtime-error",
          severity: 0.8,
          description: "Stack overflow / RecursionError on non-empty islands",
          topics_affected: ["depth-first-search"],
        },
      ],
      topics: [
        {
          topic: "depth-first-search",
          relevance_weight: 0.95,
          mastery_score: 0.3,
          difficulty_weight: 0.55,
          evidence: "Attempted DFS flood fill but critical visited bug",
          mistakes: ["forgot to mark visited", "infinite recursion"],
          strengths: ["correct neighbor expansion idea"],
        },
        {
          topic: "graph",
          relevance_weight: 0.85,
          mastery_score: 0.35,
          difficulty_weight: 0.5,
          evidence: "Grid as implicit graph",
          mistakes: ["failed component traversal"],
        },
        {
          topic: "matrix",
          relevance_weight: 0.7,
          mastery_score: 0.5,
          difficulty_weight: 0.4,
          evidence: "2D grid iteration",
        },
      ],
      summary: "Recognized DFS approach but solution is incorrect without marking visited.",
      better_approach: "Set grid[r][c]='0' (or use visited set) before recursing.",
      improve: ["Mark visited on entry", "Consider BFS alternative"],
      practice: ["depth-first-search", "breadth-first-search", "graph"],
    }),
  },

  // ─── 9. Validate BST — good recursive ──────────────────────────────────
  {
    number: 9,
    slug: "validate-binary-search-tree",
    title: "Validate Binary Search Tree",
    difficulty: "medium",
    url: "https://leetcode.com/problems/validate-binary-search-tree/",
    description:
      "Given the root of a binary tree, determine if it is a valid binary search tree (BST). A valid BST has left subtree keys < node and right subtree keys > node, recursively.",
    constraints: "The number of nodes is in [1, 10^4]. -2^31 <= Node.val <= 2^31 - 1.",
    language: "python",
    code: `def isValidBST(root):
    def valid(node, lo, hi):
        if not node:
            return True
        if node.val <= lo or node.val >= hi:
            return False
        return valid(node.left, lo, node.val) and valid(node.right, node.val, hi)
    return valid(root, float('-inf'), float('inf'))
`,
    expectedTopics: ["binary-tree", "binary-search-tree", "depth-first-search"],
    irrelevantTopics: ["heap", "sliding-window", "hash-table"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(n)", "O(N)"],
      space_complexity: ["O(h)", "O(n)", "O(N)", "O(log n)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Validate Binary Search Tree",
      url: "https://leetcode.com/problems/validate-binary-search-tree/",
      difficulty: "medium",
      description_summary: "BST validation with min/max bounds DFS",
      correctness: 1.0,
      algorithm: 0.96,
      data_structure: 0.92,
      time_efficiency: 1.0,
      space_efficiency: 0.9,
      estimated_time: "O(n)",
      optimal_time: "O(n)",
      estimated_space: "O(h)",
      optimal_space: "O(h)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "binary-search-tree",
          relevance_weight: 1.0,
          mastery_score: 0.95,
          difficulty_weight: 0.6,
          evidence: "Correct BST invariant with bounds",
          strengths: ["strict inequalities for uniqueness"],
        },
        {
          topic: "binary-tree",
          relevance_weight: 0.85,
          mastery_score: 0.9,
          difficulty_weight: 0.45,
          evidence: "Recursive tree traversal",
        },
        {
          topic: "depth-first-search",
          relevance_weight: 0.7,
          mastery_score: 0.88,
          difficulty_weight: 0.4,
          evidence: "DFS with state (lo, hi)",
        },
      ],
      summary: "Excellent BST validation with bound propagation.",
    }),
  },

  // ─── 10. Kth Largest — good heap ───────────────────────────────────────
  {
    number: 10,
    slug: "kth-largest-element-in-an-array",
    title: "Kth Largest Element in an Array",
    difficulty: "medium",
    url: "https://leetcode.com/problems/kth-largest-element-in-an-array/",
    description:
      "Given an integer array nums and an integer k, return the kth largest element in the array. Note that it is the kth largest element in sorted order, not the kth distinct element.",
    constraints: "1 <= k <= nums.length <= 10^5. -10^4 <= nums[i] <= 10^4.",
    language: "python",
    code: `import heapq
def findKthLargest(nums, k):
    heap = []
    for n in nums:
        heapq.heappush(heap, n)
        if len(heap) > k:
            heapq.heappop(heap)
    return heap[0]
`,
    expectedTopics: ["heap", "priority-queue"],
    irrelevantTopics: ["dynamic-programming", "graph", "tree"],
    quality: "good",
    expected: {
      time_complexity: ["O(n log k)", "O(N log k)", "O(n log K)"],
      space_complexity: ["O(k)", "O(K)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Kth Largest Element in an Array",
      url: "https://leetcode.com/problems/kth-largest-element-in-an-array/",
      difficulty: "medium",
      description_summary: "Min-heap of size k for kth largest",
      correctness: 1.0,
      algorithm: 0.92,
      data_structure: 0.95,
      time_efficiency: 0.9,
      space_efficiency: 0.88,
      optimality: 0.88,
      estimated_time: "O(n log k)",
      optimal_time: "O(n)",
      estimated_space: "O(k)",
      optimal_space: "O(1)",
      is_time_optimal: false,
      is_space_optimal: false,
      known_pattern: true,
      topics: [
        {
          topic: "heap",
          relevance_weight: 1.0,
          mastery_score: 0.92,
          difficulty_weight: 0.55,
          evidence: "Min-heap of size k",
          strengths: ["correct heap invariant"],
        },
        {
          topic: "priority-queue",
          relevance_weight: 0.9,
          mastery_score: 0.9,
          difficulty_weight: 0.5,
          evidence: "Priority queue selection",
        },
        {
          topic: "arrays",
          relevance_weight: 0.4,
          mastery_score: 0.8,
          difficulty_weight: 0.2,
          evidence: "Linear scan of input array",
        },
      ],
      summary: "Good heap solution; quickselect would be average O(n).",
      improve: ["Optional: quickselect for average linear time"],
    }),
  },

  // ─── 11. Coin Change — strong DP ───────────────────────────────────────
  {
    number: 11,
    slug: "coin-change",
    title: "Coin Change",
    difficulty: "medium",
    url: "https://leetcode.com/problems/coin-change/",
    description:
      "You are given an integer array coins representing coins of different denominations and an integer amount. Return the fewest number of coins needed to make up that amount. If impossible, return -1.",
    constraints: "1 <= coins.length <= 12. 1 <= amount <= 10^4.",
    language: "python",
    code: `def coinChange(coins, amount):
    INF = amount + 1
    dp = [INF] * (amount + 1)
    dp[0] = 0
    for a in range(1, amount + 1):
        for c in coins:
            if c <= a:
                dp[a] = min(dp[a], dp[a - c] + 1)
    return dp[amount] if dp[amount] < INF else -1
`,
    expectedTopics: ["dynamic-programming"],
    irrelevantTopics: ["graph", "heap", "binary-search"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(amount * n)", "O(n * amount)", "O(A*n)", "O(n*A)"],
      space_complexity: ["O(amount)", "O(A)"],
      min_correctness: 0.9,
      topic_mastery: { "dynamic-programming": { min: 0.85 } },
    },
    ai: buildMockAiEvaluation({
      title: "Coin Change",
      url: "https://leetcode.com/problems/coin-change/",
      difficulty: "medium",
      description_summary: "Classic unbounded knapsack DP for min coins",
      correctness: 1.0,
      algorithm: 0.96,
      time_efficiency: 0.95,
      space_efficiency: 0.9,
      optimality: 0.95,
      estimated_time: "O(amount * n)",
      optimal_time: "O(amount * n)",
      estimated_space: "O(amount)",
      optimal_space: "O(amount)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "dynamic-programming",
          relevance_weight: 1.0,
          mastery_score: 0.94,
          difficulty_weight: 0.7,
          evidence: "Bottom-up DP min coins recurrence",
          strengths: ["correct base case", "optimal substructure"],
        },
        {
          topic: "tabulation",
          relevance_weight: 0.75,
          mastery_score: 0.92,
          difficulty_weight: 0.55,
          evidence: "1D tabulation array",
        },
        {
          topic: "knapsack",
          relevance_weight: 0.65,
          mastery_score: 0.88,
          difficulty_weight: 0.6,
          evidence: "Unbounded knapsack variant",
        },
      ],
      summary: "Strong bottom-up DP solution for coin change.",
      done_well: ["Correct INF sentinel", "Standard recurrence"],
    }),
  },

  // ─── 12. Combination Sum — good backtracking ───────────────────────────
  {
    number: 12,
    slug: "combination-sum",
    title: "Combination Sum",
    difficulty: "medium",
    url: "https://leetcode.com/problems/combination-sum/",
    description:
      "Given an array of distinct integers candidates and a target integer target, return a list of all unique combinations of candidates where the chosen numbers sum to target. You may reuse the same number unlimited times.",
    constraints: "1 <= candidates.length <= 30. 2 <= candidates[i] <= 40. 1 <= target <= 40.",
    language: "python",
    code: `def combinationSum(candidates, target):
    res = []
    candidates.sort()
    def bt(start, remain, path):
        if remain == 0:
            res.append(path[:])
            return
        for i in range(start, len(candidates)):
            c = candidates[i]
            if c > remain:
                break
            path.append(c)
            bt(i, remain - c, path)
            path.pop()
    bt(0, target, [])
    return res
`,
    expectedTopics: ["backtracking", "recursion"],
    irrelevantTopics: ["heap", "graph", "binary-search"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(2^t)", "O(n^t)", "exponential", "O(2^n)"],
      space_complexity: ["O(t)", "O(target)", "O(n)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Combination Sum",
      url: "https://leetcode.com/problems/combination-sum/",
      difficulty: "medium",
      description_summary: "Backtracking with reuse of same candidate index",
      correctness: 1.0,
      algorithm: 0.94,
      time_efficiency: 0.85,
      space_efficiency: 0.88,
      optimality: 0.9,
      estimated_time: "O(2^t)",
      optimal_time: "O(2^t)",
      estimated_space: "O(t)",
      optimal_space: "O(t)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "backtracking",
          relevance_weight: 1.0,
          mastery_score: 0.93,
          difficulty_weight: 0.65,
          evidence: "DFS backtracking with path undo",
          strengths: ["prune when c > remain", "reuse via bt(i,...)"],
        },
        {
          topic: "recursion",
          relevance_weight: 0.8,
          mastery_score: 0.9,
          difficulty_weight: 0.45,
          evidence: "Recursive search tree",
        },
      ],
      summary: "Clean combination-sum backtracking.",
    }),
  },

  // ─── 13. Course Schedule — good topo ───────────────────────────────────
  {
    number: 13,
    slug: "course-schedule",
    title: "Course Schedule",
    difficulty: "medium",
    url: "https://leetcode.com/problems/course-schedule/",
    description:
      "There are a total of numCourses courses labeled from 0 to numCourses - 1. You are given an array prerequisites where prerequisites[i] = [ai, bi] indicates you must take course bi first if you want to take course ai. Return true if you can finish all courses.",
    constraints: "1 <= numCourses <= 2000. 0 <= prerequisites.length <= 5000.",
    language: "python",
    code: `from collections import defaultdict, deque
def canFinish(numCourses, prerequisites):
    graph = defaultdict(list)
    indeg = [0] * numCourses
    for a, b in prerequisites:
        graph[b].append(a)
        indeg[a] += 1
    q = deque([i for i in range(numCourses) if indeg[i] == 0])
    taken = 0
    while q:
        u = q.popleft()
        taken += 1
        for v in graph[u]:
            indeg[v] -= 1
            if indeg[v] == 0:
                q.append(v)
    return taken == numCourses
`,
    expectedTopics: ["graph", "topological-sort", "cycle-detection"],
    irrelevantTopics: ["dynamic-programming", "heap", "binary-search"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(V+E)", "O(v+e)", "O(n+m)", "O(N+E)"],
      space_complexity: ["O(V+E)", "O(v+e)", "O(n+m)", "O(N)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Course Schedule",
      url: "https://leetcode.com/problems/course-schedule/",
      difficulty: "medium",
      description_summary: "Kahn's algorithm topological sort for cycle detection",
      correctness: 1.0,
      algorithm: 0.95,
      data_structure: 0.92,
      time_efficiency: 0.96,
      space_efficiency: 0.9,
      estimated_time: "O(V+E)",
      optimal_time: "O(V+E)",
      estimated_space: "O(V+E)",
      optimal_space: "O(V+E)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "topological-sort",
          relevance_weight: 1.0,
          mastery_score: 0.94,
          difficulty_weight: 0.65,
          evidence: "Kahn BFS topo with indegrees",
          strengths: ["correct indegree updates"],
        },
        {
          topic: "cycle-detection",
          relevance_weight: 0.9,
          mastery_score: 0.92,
          difficulty_weight: 0.6,
          evidence: "Incomplete topo implies cycle",
        },
        {
          topic: "graph",
          relevance_weight: 0.85,
          mastery_score: 0.9,
          difficulty_weight: 0.5,
          evidence: "Adjacency list digraph",
        },
        {
          topic: "breadth-first-search",
          relevance_weight: 0.7,
          mastery_score: 0.88,
          difficulty_weight: 0.45,
          evidence: "Queue-based Kahn BFS",
        },
      ],
      summary: "Solid topological sort for course prerequisites.",
    }),
  },

  // ─── 14. LIS — suboptimal O(n²) DP (correct but not binary-search opt) ─
  {
    number: 14,
    slug: "longest-increasing-subsequence",
    title: "Longest Increasing Subsequence",
    difficulty: "medium",
    url: "https://leetcode.com/problems/longest-increasing-subsequence/",
    description:
      "Given an integer array nums, return the length of the longest strictly increasing subsequence.",
    constraints: "1 <= nums.length <= 2500. -10^4 <= nums[i] <= 10^4.",
    language: "python",
    code: `def lengthOfLIS(nums):
    n = len(nums)
    dp = [1] * n
    for i in range(n):
        for j in range(i):
            if nums[j] < nums[i]:
                dp[i] = max(dp[i], dp[j] + 1)
    return max(dp) if dp else 0
`,
    expectedTopics: ["dynamic-programming"],
    irrelevantTopics: ["graph", "heap", "tree"],
    quality: "suboptimal-space",
    expected: {
      time_complexity: ["O(n^2)", "O(n²)", "O(N^2)"],
      space_complexity: ["O(n)", "O(N)"],
      min_correctness: 0.9,
      max_time_efficiency: 0.75,
      topic_mastery: {
        "dynamic-programming": { min: 0.75 },
        "binary-search": { max: 0.4 },
      },
    },
    ai: buildMockAiEvaluation({
      title: "Longest Increasing Subsequence",
      url: "https://leetcode.com/problems/longest-increasing-subsequence/",
      difficulty: "medium",
      description_summary: "Classic O(n^2) LIS DP; not the O(n log n) patience approach",
      correctness: 1.0,
      algorithm: 0.78,
      time_efficiency: 0.55,
      space_efficiency: 0.85,
      optimality: 0.55,
      bruteforce: false,
      is_optimal: false,
      known_pattern: true,
      estimated_time: "O(n^2)",
      optimal_time: "O(n log n)",
      estimated_space: "O(n)",
      optimal_space: "O(n)",
      is_time_optimal: false,
      complexity_reasoning: "Nested DP is correct but O(n log n) via tails + binary search is better",
      topics: [
        {
          topic: "dynamic-programming",
          relevance_weight: 1.0,
          mastery_score: 0.85,
          difficulty_weight: 0.7,
          evidence: "Standard LIS DP recurrence",
          strengths: ["correct dp[i] definition"],
          mistakes: ["did not use O(n log n) optimization"],
        },
        {
          topic: "longest-increasing-subsequence",
          relevance_weight: 0.95,
          mastery_score: 0.8,
          difficulty_weight: 0.7,
          evidence: "LIS pattern recognition",
        },
        {
          topic: "binary-search",
          relevance_weight: 0.25,
          mastery_score: 0.15,
          difficulty_weight: 0.7,
          evidence: "Optimal LIS uses binary search; not demonstrated",
          mistakes: ["missed patience sorting / tails array"],
        },
        {
          topic: "arrays",
          relevance_weight: 0.5,
          mastery_score: 0.8,
          difficulty_weight: 0.3,
          evidence: "Array DP table",
        },
      ],
      summary: "Correct O(n^2) LIS; room to optimize with binary search.",
      better_approach: "Maintain increasing tails array and binary search insertion points for O(n log n).",
      improve: ["binary-search optimization for LIS"],
      practice: ["binary-search", "longest-increasing-subsequence"],
    }),
  },

  // ─── 15. Trapping Rain Water — excellent two pointers ──────────────────
  {
    number: 15,
    slug: "trapping-rain-water",
    title: "Trapping Rain Water",
    difficulty: "hard",
    url: "https://leetcode.com/problems/trapping-rain-water/",
    description:
      "Given n non-negative integers representing an elevation map where the width of each bar is 1, compute how much water it can trap after raining.",
    constraints: "n == height.length. 1 <= n <= 2 * 10^4. 0 <= height[i] <= 10^5.",
    language: "python",
    code: `def trap(height):
    if not height:
        return 0
    left, right = 0, len(height) - 1
    left_max = right_max = 0
    water = 0
    while left < right:
        if height[left] < height[right]:
            if height[left] >= left_max:
                left_max = height[left]
            else:
                water += left_max - height[left]
            left += 1
        else:
            if height[right] >= right_max:
                right_max = height[right]
            else:
                water += right_max - height[right]
            right -= 1
    return water
`,
    expectedTopics: ["two-pointers", "arrays"],
    irrelevantTopics: ["dynamic-programming", "graph", "heap"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(n)", "O(N)"],
      space_complexity: ["O(1)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Trapping Rain Water",
      url: "https://leetcode.com/problems/trapping-rain-water/",
      difficulty: "hard",
      description_summary: "Two-pointer trapping rain water O(1) space",
      correctness: 1.0,
      algorithm: 0.97,
      time_efficiency: 1.0,
      space_efficiency: 1.0,
      optimality: 0.98,
      estimated_time: "O(n)",
      optimal_time: "O(n)",
      estimated_space: "O(1)",
      optimal_space: "O(1)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "two-pointers",
          relevance_weight: 1.0,
          mastery_score: 0.96,
          difficulty_weight: 0.8,
          evidence: "Two pointers with left_max/right_max",
          strengths: ["O(1) space two-pointer"],
        },
        {
          topic: "arrays",
          relevance_weight: 0.7,
          mastery_score: 0.9,
          difficulty_weight: 0.5,
          evidence: "Elevation array processing",
        },
      ],
      summary: "Optimal two-pointer hard problem solution.",
    }),
  },

  // ─── 16. Word Ladder — partial / incomplete BFS ────────────────────────
  {
    number: 16,
    slug: "word-ladder",
    title: "Word Ladder",
    difficulty: "hard",
    url: "https://leetcode.com/problems/word-ladder/",
    description:
      "A transformation sequence from beginWord to endWord using a dictionary wordList is a sequence of words beginWord -> s1 -> s2 -> ... -> sk such that every adjacent pair differs by one letter. Return the number of words in the shortest transformation sequence, or 0 if none exists.",
    constraints: "1 <= beginWord.length <= 10. wordList length up to 5000.",
    language: "python",
    code: `def ladderLength(beginWord, endWord, wordList):
    # Incomplete: only checks direct one-letter neighbors of beginWord
    words = set(wordList)
    if endWord not in words:
        return 0
    def one_diff(a, b):
        return sum(x != y for x, y in zip(a, b)) == 1
    if one_diff(beginWord, endWord):
        return 2
    for w in words:
        if one_diff(beginWord, w) and one_diff(w, endWord):
            return 3
    return 0
`,
    expectedTopics: ["graph", "breadth-first-search"],
    irrelevantTopics: ["dynamic-programming", "heap", "binary-search"],
    quality: "partial",
    expected: {
      time_complexity: ["O(n*L)", "O(N*L)", "O(n)", "O(N)", "O(n^2 * L)"],
      space_complexity: ["O(n)", "O(N)"],
      max_correctness: 0.45,
      must_have_errors: true,
      error_types_any_of: ["incomplete-solution", "incorrect-algorithm", "wrong-answer"],
      topic_mastery: {
        "breadth-first-search": { max: 0.45 },
      },
    },
    ai: buildMockAiEvaluation({
      title: "Word Ladder",
      url: "https://leetcode.com/problems/word-ladder/",
      difficulty: "hard",
      description_summary: "Incomplete ladder search; not full BFS",
      correctness: 0.25,
      correctness_reason: "Only handles path lengths 2-3; fails longer ladders",
      algorithm: 0.3,
      data_structure: 0.4,
      edge_cases: 0.2,
      time_efficiency: 0.35,
      space_efficiency: 0.5,
      optimality: 0.2,
      estimated_time: "O(n^2 * L)",
      optimal_time: "O(n * L^2)",
      estimated_space: "O(n)",
      optimal_space: "O(n)",
      is_optimal: false,
      known_pattern: false,
      errors: [
        {
          type: "incomplete-solution",
          severity: 0.9,
          description: "Does not perform multi-level BFS on word graph",
          topics_affected: ["breadth-first-search", "graph"],
        },
        {
          type: "incorrect-algorithm",
          severity: 0.8,
          description: "Hard-codes short path checks instead of shortest path search",
          topics_affected: ["breadth-first-search"],
        },
        {
          type: "wrong-answer",
          severity: 0.85,
          description: "Returns 0 for valid ladders longer than 3",
          topics_affected: ["graph"],
        },
      ],
      topics: [
        {
          topic: "breadth-first-search",
          relevance_weight: 0.95,
          mastery_score: 0.25,
          difficulty_weight: 0.85,
          evidence: "Problem requires BFS; solution does not implement it",
          mistakes: ["no queue BFS", "incomplete search"],
        },
        {
          topic: "graph",
          relevance_weight: 0.9,
          mastery_score: 0.3,
          difficulty_weight: 0.8,
          evidence: "Word graph idea partially present",
          mistakes: ["no systematic graph traversal"],
        },
        {
          topic: "strings",
          relevance_weight: 0.5,
          mastery_score: 0.55,
          difficulty_weight: 0.4,
          evidence: "One-letter difference helper",
        },
      ],
      summary: "Incomplete hard problem attempt; BFS mastery not demonstrated.",
      better_approach: "BFS from beginWord, generating neighbors by changing one char at a time.",
      practice: ["breadth-first-search", "graph"],
    }),
  },

  // ─── 17. Edit Distance — strong hard DP ────────────────────────────────
  {
    number: 17,
    slug: "edit-distance",
    title: "Edit Distance",
    difficulty: "hard",
    url: "https://leetcode.com/problems/edit-distance/",
    description:
      "Given two strings word1 and word2, return the minimum number of operations required to convert word1 to word2. Operations: insert, delete, replace a character.",
    constraints: "0 <= word1.length, word2.length <= 500.",
    language: "python",
    code: `def minDistance(word1, word2):
    m, n = len(word1), len(word2)
    dp = [[0] * (n + 1) for _ in range(m + 1)]
    for i in range(m + 1):
        dp[i][0] = i
    for j in range(n + 1):
        dp[0][j] = j
    for i in range(1, m + 1):
        for j in range(1, n + 1):
            if word1[i - 1] == word2[j - 1]:
                dp[i][j] = dp[i - 1][j - 1]
            else:
                dp[i][j] = 1 + min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
    return dp[m][n]
`,
    expectedTopics: ["dynamic-programming", "strings"],
    irrelevantTopics: ["graph", "heap", "binary-search"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(m*n)", "O(mn)", "O(m × n)"],
      space_complexity: ["O(m*n)", "O(mn)", "O(m × n)"],
      min_correctness: 0.9,
      topic_mastery: { "dynamic-programming": { min: 0.85 } },
    },
    ai: buildMockAiEvaluation({
      title: "Edit Distance",
      url: "https://leetcode.com/problems/edit-distance/",
      difficulty: "hard",
      description_summary: "Classic Levenshtein DP table",
      correctness: 1.0,
      algorithm: 0.97,
      time_efficiency: 0.95,
      space_efficiency: 0.75,
      optimality: 0.9,
      estimated_time: "O(m*n)",
      optimal_time: "O(m*n)",
      estimated_space: "O(m*n)",
      optimal_space: "O(min(m,n))",
      is_time_optimal: true,
      is_space_optimal: false,
      known_pattern: true,
      topics: [
        {
          topic: "dynamic-programming",
          relevance_weight: 1.0,
          mastery_score: 0.96,
          difficulty_weight: 0.85,
          evidence: "2D edit distance DP with correct transitions",
          strengths: ["insert/delete/replace cases", "base cases"],
        },
        {
          topic: "strings",
          relevance_weight: 0.75,
          mastery_score: 0.9,
          difficulty_weight: 0.5,
          evidence: "Character-level string DP",
        },
        {
          topic: "tabulation",
          relevance_weight: 0.7,
          mastery_score: 0.93,
          difficulty_weight: 0.6,
          evidence: "Full 2D table fill",
        },
      ],
      summary: "Strong hard DP solution for edit distance.",
      improve: ["Optional space optimization to O(min(m,n))"],
    }),
  },

  // ─── 18. Merge K Sorted Lists — good heap ──────────────────────────────
  {
    number: 18,
    slug: "merge-k-sorted-lists",
    title: "Merge k Sorted Lists",
    difficulty: "hard",
    url: "https://leetcode.com/problems/merge-k-sorted-lists/",
    description:
      "You are given an array of k linked-lists lists, each linked-list is sorted in ascending order. Merge all the linked-lists into one sorted linked-list and return it.",
    constraints: "k == lists.length. 0 <= k <= 10^4. 0 <= lists[i].length <= 500.",
    language: "python",
    code: `import heapq
class ListNode:
    def __init__(self, val=0, next=None):
        self.val = val
        self.next = next

def mergeKLists(lists):
    heap = []
    for i, node in enumerate(lists):
        if node:
            heapq.heappush(heap, (node.val, i, node))
    dummy = ListNode(0)
    cur = dummy
    while heap:
        val, i, node = heapq.heappop(heap)
        cur.next = node
        cur = cur.next
        if node.next:
            heapq.heappush(heap, (node.next.val, i, node.next))
    return dummy.next
`,
    expectedTopics: ["linked-list", "heap"],
    irrelevantTopics: ["dynamic-programming", "binary-search", "backtracking"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(N log k)", "O(n log k)", "O(N log K)"],
      space_complexity: ["O(k)", "O(K)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Merge k Sorted Lists",
      url: "https://leetcode.com/problems/merge-k-sorted-lists/",
      difficulty: "hard",
      description_summary: "Min-heap merge of k sorted linked lists",
      correctness: 1.0,
      algorithm: 0.95,
      data_structure: 0.96,
      time_efficiency: 0.95,
      space_efficiency: 0.9,
      estimated_time: "O(N log k)",
      optimal_time: "O(N log k)",
      estimated_space: "O(k)",
      optimal_space: "O(k)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "heap",
          relevance_weight: 1.0,
          mastery_score: 0.95,
          difficulty_weight: 0.75,
          evidence: "k-way merge with min-heap",
          strengths: ["index tie-breaker for uniqueness"],
        },
        {
          topic: "linked-list",
          relevance_weight: 0.9,
          mastery_score: 0.9,
          difficulty_weight: 0.55,
          evidence: "Pointer wiring of merged list",
        },
        {
          topic: "priority-queue",
          relevance_weight: 0.85,
          mastery_score: 0.93,
          difficulty_weight: 0.7,
          evidence: "Priority queue of list heads",
        },
      ],
      summary: "Excellent hard heap + linked list merge.",
    }),
  },

  // ─── 19. Largest Rectangle in Histogram — good mono stack ──────────────
  {
    number: 19,
    slug: "largest-rectangle-in-histogram",
    title: "Largest Rectangle in Histogram",
    difficulty: "hard",
    url: "https://leetcode.com/problems/largest-rectangle-in-histogram/",
    description:
      "Given an array of integers heights representing the histogram's bar height where the width of each bar is 1, return the area of the largest rectangle in the histogram.",
    constraints: "1 <= heights.length <= 10^5. 0 <= heights[i] <= 10^4.",
    language: "python",
    code: `def largestRectangleArea(heights):
    stack = [-1]
    best = 0
    for i, h in enumerate(heights + [0]):
        while stack[-1] != -1 and heights[stack[-1]] > h:
            height = heights[stack.pop()]
            width = i - stack[-1] - 1
            best = max(best, height * width)
        stack.append(i)
    return best
`,
    expectedTopics: ["monotonic-stack", "arrays"],
    irrelevantTopics: ["dynamic-programming", "graph", "heap"],
    quality: "excellent",
    expected: {
      time_complexity: ["O(n)", "O(N)"],
      space_complexity: ["O(n)", "O(N)"],
      min_correctness: 0.9,
    },
    ai: buildMockAiEvaluation({
      title: "Largest Rectangle in Histogram",
      url: "https://leetcode.com/problems/largest-rectangle-in-histogram/",
      difficulty: "hard",
      description_summary: "Monotonic increasing stack for largest rectangle",
      correctness: 1.0,
      algorithm: 0.96,
      data_structure: 0.95,
      time_efficiency: 1.0,
      space_efficiency: 0.9,
      estimated_time: "O(n)",
      optimal_time: "O(n)",
      estimated_space: "O(n)",
      optimal_space: "O(n)",
      is_optimal: true,
      known_pattern: true,
      topics: [
        {
          topic: "monotonic-stack",
          relevance_weight: 1.0,
          mastery_score: 0.95,
          difficulty_weight: 0.85,
          evidence: "Monotonic stack with sentinel 0 height",
          strengths: ["correct width via stack bounds"],
        },
        {
          topic: "stack",
          relevance_weight: 0.7,
          mastery_score: 0.9,
          difficulty_weight: 0.5,
          evidence: "Stack indices of bars",
        },
        {
          topic: "arrays",
          relevance_weight: 0.55,
          mastery_score: 0.85,
          difficulty_weight: 0.35,
          evidence: "Heights array scan",
        },
      ],
      summary: "Optimal monotonic stack solution for histogram rectangle.",
    }),
  },

  // ─── 20. Median of Two Sorted Arrays — incorrect / naive merge ─────────
  {
    number: 20,
    slug: "median-of-two-sorted-arrays",
    title: "Median of Two Sorted Arrays",
    difficulty: "hard",
    url: "https://leetcode.com/problems/median-of-two-sorted-arrays/",
    description:
      "Given two sorted arrays nums1 and nums2 of size m and n respectively, return the median of the two sorted arrays. The overall run time complexity should be O(log (m+n)).",
    constraints: "nums1.length == m. nums2.length == n. 0 <= m, n <= 1000. 1 <= m + n <= 2000.",
    language: "python",
    code: `def findMedianSortedArrays(nums1, nums2):
    # Incorrect approach for required complexity: merge then pick middle
    merged = sorted(nums1 + nums2)
    n = len(merged)
    if n % 2 == 1:
        return float(merged[n // 2])
    return (merged[n // 2 - 1] + merged[n // 2]) / 2.0
`,
    expectedTopics: ["binary-search", "divide-and-conquer", "arrays"],
    irrelevantTopics: ["dynamic-programming", "graph", "heap"],
    quality: "bruteforce",
    expected: {
      time_complexity: ["O((m+n) log (m+n))", "O((m+n) log(m+n))", "O(n log n)", "O((m+n)log(m+n))"],
      space_complexity: ["O(m+n)", "O(n)", "O(m + n)"],
      min_correctness: 0.85,
      max_time_efficiency: 0.5,
      max_optimality: 0.4,
      topic_mastery: {
        "binary-search": { max: 0.35 },
        "divide-and-conquer": { max: 0.35 },
      },
    },
    ai: buildMockAiEvaluation({
      title: "Median of Two Sorted Arrays",
      url: "https://leetcode.com/problems/median-of-two-sorted-arrays/",
      difficulty: "hard",
      description_summary: "Correct median via full merge/sort; misses required O(log(m+n))",
      correctness: 0.95,
      correctness_reason: "Produces correct median values but violates complexity requirement",
      algorithm: 0.35,
      data_structure: 0.6,
      time_efficiency: 0.3,
      space_efficiency: 0.4,
      optimality: 0.25,
      bruteforce: true,
      is_optimal: false,
      known_pattern: false,
      underengineering: true,
      estimated_time: "O((m+n) log (m+n))",
      optimal_time: "O(log (m+n))",
      estimated_space: "O(m+n)",
      optimal_space: "O(1)",
      is_time_optimal: false,
      is_space_optimal: false,
      complexity_reasoning: "Concat + sort is O((m+n) log(m+n)); required is binary search partition O(log(m+n))",
      errors: [
        {
          type: "complexity-too-high",
          severity: 0.85,
          description: "Does not meet O(log(m+n)) requirement",
          topics_affected: ["binary-search", "divide-and-conquer", "complexity-analysis"],
        },
      ],
      topics: [
        {
          topic: "binary-search",
          relevance_weight: 0.9,
          mastery_score: 0.15,
          difficulty_weight: 0.9,
          evidence: "Required binary partition not used",
          mistakes: ["no binary search on partition"],
        },
        {
          topic: "divide-and-conquer",
          relevance_weight: 0.75,
          mastery_score: 0.2,
          difficulty_weight: 0.85,
          evidence: "Divide-and-conquer median approach not demonstrated",
          mistakes: ["sorted merge instead of partition"],
        },
        {
          topic: "arrays",
          relevance_weight: 0.6,
          mastery_score: 0.75,
          difficulty_weight: 0.4,
          evidence: "Array concatenation and indexing",
          strengths: ["correct median index math"],
        },
        {
          topic: "sorting",
          relevance_weight: 0.5,
          mastery_score: 0.7,
          difficulty_weight: 0.3,
          evidence: "Used sorting to find median",
        },
        {
          topic: "complexity-analysis",
          relevance_weight: 0.7,
          mastery_score: 0.25,
          difficulty_weight: 0.7,
          evidence: "Ignored stated complexity constraint",
          mistakes: ["complexity-too-high"],
        },
      ],
      summary: "Correct answers via merge/sort but fails hard complexity requirement.",
      better_approach: "Binary search the partition of the shorter array to balance left/right halves.",
      improve: ["binary-search on partitions", "O(1) extra space"],
      practice: ["binary-search", "divide-and-conquer"],
    }),
  },
];

export const DUPLICATE_TWO_SUM = LIFECYCLE_QUESTIONS[0];
