Feature: Gantt chart view
  As a user
  I want to see my tasks on a timeline and change their dates and dependencies there
  So that I can plan the work and what waits for what in one place

  Background:
    Given I am on the task management application
    And today is "2026-12-16"

  Scenario: Switch to the Gantt view
    Given the following tasks exist:
      | title  | start date | due date   |
      | Design | 2026-12-15 | 2026-12-17 |
    When I switch to the Gantt view
    Then the Gantt chart lists the tasks in order "Design"

  Scenario: An empty chart says there are no tasks
    When I switch to the Gantt view
    Then the Gantt view shows the text "No tasks yet"

  Scenario: A bar spans the days from start to due date
    Given the following tasks exist:
      | title  | start date | due date   |
      | Design | 2026-12-15 | 2026-12-17 |
    When I switch to the Gantt view
    Then the Gantt bar of "Design" runs from "2026-12-15" to "2026-12-17"

  Scenario: A task without a due date covers only its start date
    Given the following tasks exist:
      | title  | start date | due date |
      | Design | 2026-12-15 |          |
    When I switch to the Gantt view
    Then the Gantt bar of "Design" runs from "2026-12-15" to "2026-12-15"

  Scenario: The timeline covers whole weeks around all tasks and today, with a spare week each side
    Given the following tasks exist:
      | title   | start date | due date   |
      | Design  | 2026-12-09 | 2026-12-10 |
      | Release | 2026-12-30 | 2027-01-05 |
    When I switch to the Gantt view
    Then the timeline runs from "2026-11-30" to "2027-01-17"
    And today is marked in the timeline

  Scenario: Tasks that depend on others are listed below them
    Given the following tasks exist:
      | title   | start date | due date   | depends on |
      | Design  | 2026-12-10 | 2026-12-11 |            |
      | Docs    | 2026-12-11 | 2026-12-12 |            |
      | Build   | 2026-12-14 | 2026-12-15 | Design     |
      | Test    | 2026-12-16 | 2026-12-17 | Build      |
      | Announce| 2026-12-12 | 2026-12-13 | Design     |
    When I switch to the Gantt view
    Then the Gantt chart lists the tasks in order "Design, Announce, Build, Test, Docs"

  Scenario: Dependencies are drawn as arrows
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-14 | 2026-12-15 | Design     |
      | Docs   | 2026-12-10 | 2026-12-11 |            |
    When I switch to the Gantt view
    Then the chart has an arrow from "Design" to "Build"
    And the chart has 1 arrow
    And the Gantt bar of "Build" is described as depending on "Design"

  Scenario: Bars are colour-coded by status
    Given the following tasks exist:
      | title | start date | status      |
      | Plan  | 2026-12-10 | To Do       |
      | Build | 2026-12-11 | In Progress |
      | Ship  | 2026-12-12 | Done        |
    When I switch to the Gantt view
    Then the Gantt bar of "Plan" has the "To Do" colour
    And the Gantt bar of "Build" has the "In Progress" colour
    And the Gantt bar of "Ship" has the "Done" colour

  Scenario: Select a task in the chart
    Given a task exists with title "Write spec", start date "2026-12-15", due date "2026-12-17", description "Draft the feature", status "In Progress" and story points "8"
    When I switch to the Gantt view
    And I click the Gantt bar of "Write spec"
    Then I see the title "Write spec"
    And I see the description "Draft the feature"

  Scenario: The chart follows a change to a dependency
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-10 | 2026-12-11 |            |
      | Build  | 2026-12-12 | 2026-12-15 | Design     |
    When I switch to the Gantt view
    And the due date of the task "Design" is changed to "2026-12-18" elsewhere
    Then the Gantt bar of "Build" runs from "2026-12-19" to "2026-12-22"

  Scenario: Drag a bar to move a task
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And I drag the Gantt bar of "Build" by 3 days
    Then the task "Build" is stored with start date "2026-12-20" and due date "2026-12-21"
    And the Gantt bar of "Build" runs from "2026-12-20" to "2026-12-21"

  Scenario: Drag the end of a bar to change the due date
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And I drag the end of the Gantt bar of "Build" by 2 days
    Then the task "Build" is stored with start date "2026-12-17" and due date "2026-12-20"

  Scenario: Drag the start of a bar to change the start date
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And I drag the start of the Gantt bar of "Build" by -2 days
    Then the task "Build" is stored with start date "2026-12-15" and due date "2026-12-18"

  Scenario: Move and resize a bar with the keyboard
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And I press Shift+ArrowRight on the Gantt bar of "Build"
    And I press Alt+Shift+ArrowRight on the Gantt bar of "Build"
    Then the task "Build" is stored with start date "2026-12-18" and due date "2026-12-20"

  Scenario: Moving a task in the chart pushes the tasks that depend on it
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 | Design     |
    When I switch to the Gantt view
    And I drag the Gantt bar of "Design" by 4 days
    Then the task "Design" is stored with start date "2026-12-18" and due date "2026-12-19"
    And the task "Build" is stored with start date "2026-12-20" and due date "2026-12-21"

  Scenario: A dependent task cannot be dragged before its earliest start
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 | Design     |
    When I switch to the Gantt view
    And I drag the Gantt bar of "Build" by -5 days
    Then the task "Build" is stored with start date "2026-12-16" and due date "2026-12-17"

  Scenario: Link two tasks by dragging from one bar to another
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And I drag the link handle of "Design" onto the Gantt bar of "Build"
    Then the chart has an arrow from "Design" to "Build"
    And the task "Build" is stored as depending on "Design"

  Scenario: A new link moves a task that starts too early
    Given the following tasks exist:
      | title  | start date | due date   |
      | Design | 2026-12-14 | 2026-12-18 |
      | Build  | 2026-12-15 | 2026-12-16 |
    When I switch to the Gantt view
    And I drag the link handle of "Design" onto the Gantt bar of "Build"
    Then the task "Build" is stored with start date "2026-12-19" and due date "2026-12-20"

  Scenario: A link that would create a cycle is refused
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 | Design     |
    When I switch to the Gantt view
    And I drag the link handle of "Build" onto the Gantt bar of "Design"
    Then I see the application error "Dependency would create a cycle"
    And the chart has 1 arrow

  Scenario: A started task cannot be linked to an unfinished one
    Given the following tasks exist:
      | title  | start date | due date   | status      |
      | Design | 2026-12-14 | 2026-12-15 | To Do       |
      | Build  | 2026-12-17 | 2026-12-18 | In Progress |
    When I switch to the Gantt view
    And I drag the link handle of "Design" onto the Gantt bar of "Build"
    Then I see the application error "Cannot start before Design is done"
    And the chart has 0 arrows

  Scenario: Remove a dependency by clicking its arrow
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 | Design     |
    When I switch to the Gantt view
    And I click the arrow from "Design" to "Build"
    And I confirm removing the dependency
    Then the chart has 0 arrows
    And the task "Build" is stored with no dependency

  Scenario: Cancel removing a dependency
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 | Design     |
    When I switch to the Gantt view
    And I click the arrow from "Design" to "Build"
    And I cancel removing the dependency
    Then the chart has 1 arrow
    And the task "Build" is stored as depending on "Design"

  Scenario: Edit a task from the chart
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And I click the Gantt bar of "Build"
    And I click Edit in the task details
    And I change the status to "In Progress" and save
    Then the Gantt bar of "Build" has the "In Progress" colour
    And the task "Build" is stored with status "In Progress"

  Scenario: Change a dependency in the task pop up
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And I double click the Gantt bar of "Build"
    And I choose the dependency "Design"
    And I save the task
    Then the chart has an arrow from "Design" to "Build"

  Scenario: A change that cannot be saved is reported
    Given the following tasks exist:
      | title  | start date | due date   | depends on |
      | Design | 2026-12-14 | 2026-12-15 |            |
      | Build  | 2026-12-17 | 2026-12-18 |            |
    When I switch to the Gantt view
    And the server does not answer API requests
    And I drag the Gantt bar of "Build" by 3 days
    Then I see the application error "Could not reach the server"
    And the Gantt bar of "Build" runs from "2026-12-17" to "2026-12-18"

  Scenario: Switch back to the list view
    Given a task exists with title "Write spec"
    When I switch to the Gantt view
    And I switch to the List view
    Then the task list is shown
