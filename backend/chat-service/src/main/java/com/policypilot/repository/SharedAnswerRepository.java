package com.policypilot.repository;

import com.policypilot.entity.SharedAnswer;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SharedAnswerRepository extends JpaRepository<SharedAnswer, String> {
}
